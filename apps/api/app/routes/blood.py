"""Signed-in blood directory with explicit consent and minimal patient information."""
from datetime import datetime, timedelta, timezone
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import Field, model_validator
from sqlalchemy.orm import Session
from ..auth import Actor, account_actor
from ..database import get_db
from ..models import AppUser, PersonalProfile, BloodRequest
from ..schemas import InputModel
from ..security import normalize_phone
from .personal import unpack, pack, audit, lock_user
router = APIRouter(prefix="/blood", tags=["Blood Bank"])
Group = Literal["A+","A-","B+","B-","AB+","AB-","O+","O-"]

class RequestCreate(InputModel):
    blood_group: Group
    area: str = Field(min_length=2,max_length=160)
    hospital: str = Field(min_length=2,max_length=200)
    component: Literal["Hospital to confirm","Whole blood","Red cells","Platelets","Plasma"] = "Hospital to confirm"
    units: int = Field(ge=1,le=20)
    needed_at: datetime
    urgent: bool = False
    patient_initials: str = Field(min_length=1,max_length=12)
    patient_age: int | None = Field(default=None,ge=0,le=120)
    contact_name: str = Field(min_length=2,max_length=100)
    relationship: str = Field(min_length=2,max_length=80)
    phone: str = Field(min_length=6,max_length=40)
    consent: Literal[True]
    @model_validator(mode="after")
    def valid(self):
        if self.needed_at.tzinfo is None:
            raise ValueError("Choose a date and time with timezone")
        if not datetime.now(timezone.utc) < self.needed_at <= datetime.now(timezone.utc)+timedelta(days=30):
            raise ValueError("Choose a future time within 30 days")
        self.phone = normalize_phone(self.phone) or ""
        if not self.phone: raise ValueError("Contact phone is required")
        return self

class Decision(InputModel):
    expected_version: int = Field(ge=1)
    status: Literal["FULFILLED","CANCELLED","HIDDEN"]

def status(row):
    due=row.needed_at if row.needed_at.tzinfo else row.needed_at.replace(tzinfo=timezone.utc)
    return "EXPIRED" if row.status=="OPEN" and due<=datetime.now(timezone.utc) else row.status

def view(row,actor,detail=False):
    data=unpack(row.content_encrypted)
    result={"id":str(row.id),"blood_group":row.blood_group,"area":row.area,"status":status(row),"needed_at":row.needed_at.isoformat(),"version":row.version,"mine":row.user_id==actor.id,**{k:data[k] for k in ("hospital","units","urgent","component")}}
    if detail: result.update({k:v for k,v in data.items() if k!="consent"})
    return result

@router.get("/donors")
def donors(group: Group | None=None, area: str=Query("",max_length=160), available:bool=False, offset:int=Query(0,ge=0,le=10000),actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    # Encrypted profile fields are never exposed to SQL or returned wholesale.
    results=[]
    for row in db.query(PersonalProfile).join(AppUser,AppUser.id==PersonalProfile.user_id).filter(AppUser.active.is_(True)).yield_per(100):
        d=unpack(row.details_encrypted)
        if not d.get("donor_listed") or not d.get("blood_group") or d.get("donor_availability")=="UNAVAILABLE": continue
        if group and d.get("blood_group")!=group: continue
        if area.casefold() not in d.get("donor_area","").casefold(): continue
        if available and d.get("donor_availability")!="AVAILABLE": continue
        results.append({"id":str(row.user_id),"name":d.get("full_name","Donor"),"blood_group":d["blood_group"],"area":d.get("donor_area",""),"availability":d.get("donor_availability","CONTACT_FIRST"),"updated_at":d.get("donor_updated_at")})
    return {"items":results[offset:offset+20],"has_more":len(results)>offset+20}

@router.get("/donors/{user_id}/contact")
def contact(user_id:UUID,actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    user=db.get(AppUser,user_id); row=db.get(PersonalProfile,user_id)
    d=unpack(row.details_encrypted) if row else {}
    if not user or not user.active or not d.get("donor_listed") or d.get("donor_availability")=="UNAVAILABLE": raise HTTPException(404,"Donor unavailable")
    audit(db,actor,"BLOOD_DONOR_CONTACT_READ",user_id);db.commit()
    return {"phone":d.get("phone","")}

@router.get("/requests")
def requests(group:Group|None=None,area:str=Query("",max_length=160),mine:bool=False,offset:int=Query(0,ge=0,le=10000),actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    q=db.query(BloodRequest).join(AppUser,AppUser.id==BloodRequest.user_id).filter(AppUser.active.is_(True))
    if mine:q=q.filter(BloodRequest.user_id==actor.id)
    else:q=q.filter(BloodRequest.status=="OPEN",BloodRequest.needed_at>datetime.now(timezone.utc))
    if group:q=q.filter(BloodRequest.blood_group==group)
    if area:q=q.filter(BloodRequest.area.ilike("%"+area.replace("%","").replace("_","")+"%"))
    rows=q.order_by(BloodRequest.created_at.desc()).offset(offset).limit(21).all()
    return {"items":[view(r,actor) for r in rows[:20]],"has_more":len(rows)>20}

@router.post("/requests",status_code=201)
def create(body:RequestCreate,actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    lock_user(db,actor.id)
    recent=db.query(BloodRequest).filter(BloodRequest.user_id==actor.id,BloodRequest.created_at>datetime.now(timezone.utc)-timedelta(days=1)).count()
    if recent>=3:raise HTTPException(429,"You can post up to three requests per day")
    payload=body.model_dump(mode="json");payload.pop("blood_group");payload.pop("area");payload.pop("needed_at")
    for old in db.query(BloodRequest).filter(BloodRequest.user_id==actor.id,BloodRequest.status=="OPEN").all():
        if old.blood_group==body.blood_group and unpack(old.content_encrypted).get("hospital")==body.hospital:raise HTTPException(409,"You already have an open request for this hospital and blood group")
    row=BloodRequest(user_id=actor.id,blood_group=body.blood_group,area=body.area,needed_at=body.needed_at,content_encrypted=pack(payload))
    db.add(row);db.flush();audit(db,actor,"BLOOD_REQUEST_CREATED",row.id);db.commit();return view(row,actor,True)

@router.get("/requests/{request_id}")
def detail(request_id:UUID,actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    row=db.get(BloodRequest,request_id)
    if not row or (row.status=="HIDDEN" and row.user_id!=actor.id):raise HTTPException(404,"Request unavailable")
    if status(row)!="OPEN" and row.user_id!=actor.id:raise HTTPException(404,"Request closed")
    audit(db,actor,"BLOOD_REQUEST_READ",row.id);db.commit();return view(row,actor,True)

@router.patch("/requests/{request_id}")
def decide(request_id:UUID,body:Decision,actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    row=db.query(BloodRequest).filter(BloodRequest.id==request_id).with_for_update().one_or_none()
    admin=actor.is_master_admin or any(role=="THANA_ADMIN" for role,_ in actor.grants)
    if not row or (row.user_id!=actor.id and not admin):raise HTTPException(404,"Request unavailable")
    if body.status=="HIDDEN" and not admin:raise HTTPException(403,"Administrator required")
    if row.version!=body.expected_version:raise HTTPException(409,"Request changed; reload")
    row.status=body.status;row.version+=1;audit(db,actor,"BLOOD_REQUEST_"+body.status,row.id);db.commit();return view(row,actor)

@router.get('/summary')
def summary(actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    listed=0
    for row in db.query(PersonalProfile).join(AppUser,AppUser.id==PersonalProfile.user_id).filter(AppUser.active.is_(True)).yield_per(100):
        d=unpack(row.details_encrypted)
        if d.get('donor_listed') and d.get('blood_group') and d.get('donor_availability')!='UNAVAILABLE':listed+=1
    q=db.query(BloodRequest).join(AppUser,AppUser.id==BloodRequest.user_id).filter(AppUser.active.is_(True))
    return {'listed_donors':listed,'open_requests':q.filter(BloodRequest.status=='OPEN',BloodRequest.needed_at>datetime.now(timezone.utc)).count(),'fulfilled_requests':q.filter(BloodRequest.status=='FULFILLED').count()}
