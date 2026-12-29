"""Authenticated community publications; no implicit organizational or task access."""
from datetime import datetime,timezone
from typing import Literal
from uuid import UUID
from fastapi import APIRouter,Depends,HTTPException,Query
from pydantic import Field,field_validator,model_validator
from sqlalchemy import or_,and_
from sqlalchemy.orm import Session
from ..auth import Actor,account_actor,current_actor
from ..database import get_db
from ..models import CommunityPost
from ..schemas import InputModel
from .personal import pack,unpack,audit,lock_user
router=APIRouter(prefix="/community",tags=["Community"])
Kind=Literal["ANNOUNCEMENT","EVENT","NEWS","SERVICE"]

def admin(actor):
    return actor.is_master_admin or any(role=="THANA_ADMIN" for role,_ in actor.grants)

def require_admin(actor):
    if not admin(actor):raise HTTPException(403,"Master or Thana administrator required")

class Content(InputModel):
    title:str=Field(min_length=2,max_length=160)
    description:str=Field(default="",max_length=4000)
    category:str=Field(default="",max_length=100)
    location:str=Field(default="",max_length=200)
    link:str=Field(default="",max_length=1000)
    @field_validator("link")
    @classmethod
    def safe_link(cls,value):
        from urllib.parse import urlparse
        if value:
            parsed=urlparse(value)
            if parsed.scheme!="https" or not parsed.hostname or parsed.username or parsed.password:raise ValueError("Use an HTTPS link without credentials")
        return value

class Publication(Content):
    kind:Kind
    published:bool=False
    starts_at:datetime|None=None
    expires_at:datetime|None=None
    @model_validator(mode="after")
    def dates(self):
        for value in (self.starts_at,self.expires_at):
            if value and value.tzinfo is None:raise ValueError("Dates must include a timezone")
        if self.kind=="EVENT" and not self.starts_at:raise ValueError("Event start is required")
        if self.starts_at and self.expires_at and self.expires_at<=self.starts_at:raise ValueError("End must follow start")
        return self

class PublicationUpdate(Publication):
    expected_version:int=Field(ge=1)
    archived:bool=False

class TaskSave(InputModel):
    title:str=Field(min_length=2,max_length=160)
    due_at:datetime|None=None
    @field_validator("due_at")
    @classmethod
    def zone(cls,value):
        if value and value.tzinfo is None:raise ValueError("Due date must include timezone")
        return value

class TaskUpdate(InputModel):
    expected_version:int=Field(ge=1)
    completed:bool
    archived:bool=False

def view(row):
    return {"id":str(row.id),"kind":row.kind,"version":row.version,"published":row.published,"archived":row.archived,"completed":row.completed,"starts_at":row.starts_at.isoformat() if row.starts_at else None,"expires_at":row.expires_at.isoformat() if row.expires_at else None,"created_at":row.created_at.isoformat(),**unpack(row.content_encrypted)}

@router.get("")
def feed(offset:int=Query(0,ge=0,le=10000),kind:Kind|None=None,actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    now=datetime.now(timezone.utc)
    q=db.query(CommunityPost).filter(CommunityPost.recipient_id.is_(None),CommunityPost.kind!="TASK",CommunityPost.published.is_(True),CommunityPost.archived.is_(False),or_(CommunityPost.expires_at.is_(None),CommunityPost.expires_at>now))
    # Events remain visible while upcoming or before their explicit end. Other
    # publications with a future start are scheduled, rather than leaked early.
    q=q.filter(or_(and_(CommunityPost.kind=="EVENT",or_(CommunityPost.starts_at>=now,CommunityPost.expires_at>now)),and_(CommunityPost.kind!="EVENT",or_(CommunityPost.starts_at.is_(None),CommunityPost.starts_at<=now))))
    if kind:q=q.filter(CommunityPost.kind==kind)
    q=q.order_by(CommunityPost.starts_at.asc(),CommunityPost.id) if kind=="EVENT" else q.order_by(CommunityPost.created_at.desc(),CommunityPost.id)
    rows=q.offset(offset).limit(51).all()
    return {"items":[view(r) for r in rows[:50]],"has_more":len(rows)>50,"can_manage":admin(actor)}

@router.get("/manage")
def management(actor:Actor=Depends(current_actor),db:Session=Depends(get_db)):
    require_admin(actor)
    rows=db.query(CommunityPost).filter(CommunityPost.recipient_id.is_(None),CommunityPost.kind!="TASK").order_by(CommunityPost.created_at.desc()).limit(200).all()
    return {"items":[view(r) for r in rows]}

@router.post("/manage",status_code=201)
def publish(body:Publication,actor:Actor=Depends(current_actor),db:Session=Depends(get_db)):
    require_admin(actor);lock_user(db,actor.id)
    if db.query(CommunityPost).filter(CommunityPost.creator_id==actor.id,CommunityPost.recipient_id.is_(None),CommunityPost.archived.is_(False)).count()>=200:raise HTTPException(429,"Archive older items before adding more")
    row=CommunityPost(creator_id=actor.id,kind=body.kind,published=body.published,starts_at=body.starts_at,expires_at=body.expires_at,content_encrypted=pack({k:getattr(body,k) for k in ("title","description","location","link","category")}))
    db.add(row);db.flush();audit(db,actor,"COMMUNITY_POST_CREATED",row.id);db.commit();return view(row)

@router.put("/manage/{post_id}")
def update(post_id:UUID,body:PublicationUpdate,actor:Actor=Depends(current_actor),db:Session=Depends(get_db)):
    require_admin(actor)
    row=db.query(CommunityPost).filter(CommunityPost.id==post_id,CommunityPost.recipient_id.is_(None),CommunityPost.kind!="TASK").with_for_update().one_or_none()
    if not row:raise HTTPException(404,"Publication not found")
    if row.version!=body.expected_version:raise HTTPException(409,"Publication changed; reload")
    row.kind=body.kind;row.published=body.published;row.archived=body.archived;row.starts_at=body.starts_at;row.expires_at=body.expires_at;row.version+=1
    row.content_encrypted=pack({k:getattr(body,k) for k in ("title","description","location","link","category")})
    audit(db,actor,"COMMUNITY_POST_UPDATED",row.id);db.commit();return view(row)

@router.get("/tasks")
def tasks(actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    rows=db.query(CommunityPost).filter(CommunityPost.kind=="TASK",CommunityPost.recipient_id==actor.id,CommunityPost.archived.is_(False)).order_by(CommunityPost.completed,CommunityPost.created_at.desc()).limit(100).all()
    return {"items":[view(r) for r in rows]}

@router.post("/tasks",status_code=201)
def add_task(body:TaskSave,actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    lock_user(db,actor.id)
    if db.query(CommunityPost).filter(CommunityPost.recipient_id==actor.id,CommunityPost.kind=="TASK",CommunityPost.archived.is_(False)).count()>=100:raise HTTPException(429,"Archive older tasks first")
    row=CommunityPost(creator_id=actor.id,recipient_id=actor.id,kind="TASK",starts_at=body.due_at,content_encrypted=pack({"title":body.title}))
    db.add(row);db.flush();audit(db,actor,"PERSONAL_TASK_CREATED",row.id);db.commit();return view(row)

@router.patch("/tasks/{task_id}")
def change_task(task_id:UUID,body:TaskUpdate,actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    row=db.query(CommunityPost).filter(CommunityPost.id==task_id,CommunityPost.kind=="TASK",CommunityPost.recipient_id==actor.id).with_for_update().one_or_none()
    if not row:raise HTTPException(404,"Task not found")
    if row.version!=body.expected_version:raise HTTPException(409,"Task changed; reload")
    row.completed=body.completed;row.archived=body.archived;row.version+=1
    audit(db,actor,"PERSONAL_TASK_UPDATED",row.id);db.commit();return view(row)

AssistanceCategory=Literal['Medical assistance','Volunteer services','Food assistance','Educational support','Environmental services','Disaster relief','Employment support','General assistance']
class AssistanceSave(InputModel):
    category:AssistanceCategory
    title:str=Field(min_length=2,max_length=160)
    description:str=Field(min_length=5,max_length=2000)
    phone:str=Field(min_length=6,max_length=40)
    consent:Literal[True]
    @field_validator('phone')
    @classmethod
    def phone_number(cls,value):
        from ..security import normalize_phone
        result=normalize_phone(value)
        if not result:raise ValueError('A valid Bangladeshi contact number is required')
        return result

class AssistanceDecision(InputModel):
    expected_version:int=Field(ge=1)
    completed:bool
    response:str=Field(min_length=2,max_length=2000)

@router.get('/assistance')
def own_assistance(actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    rows=db.query(CommunityPost).filter(CommunityPost.kind=='ASSISTANCE',CommunityPost.recipient_id==actor.id).order_by(CommunityPost.created_at.desc()).limit(100).all()
    return {'items':[view(r) for r in rows]}

@router.post('/assistance',status_code=201)
def request_assistance(body:AssistanceSave,actor:Actor=Depends(account_actor),db:Session=Depends(get_db)):
    lock_user(db,actor.id)
    if db.query(CommunityPost).filter(CommunityPost.kind=='ASSISTANCE',CommunityPost.recipient_id==actor.id,CommunityPost.completed.is_(False)).count()>=10:raise HTTPException(429,'Please wait for your open requests to be reviewed')
    row=CommunityPost(creator_id=actor.id,recipient_id=actor.id,kind='ASSISTANCE',content_encrypted=pack(body.model_dump(exclude={'consent'})))
    db.add(row);db.flush();audit(db,actor,'ASSISTANCE_REQUESTED',row.id);db.commit();return view(row)

@router.get('/assistance/manage')
def assistance_queue(offset:int=Query(0,ge=0),actor:Actor=Depends(current_actor),db:Session=Depends(get_db)):
    require_admin(actor)
    rows=db.query(CommunityPost).filter(CommunityPost.kind=='ASSISTANCE').order_by(CommunityPost.completed,CommunityPost.created_at.desc()).offset(offset).limit(51).all()
    audit(db,actor,'ASSISTANCE_QUEUE_READ',actor.id);db.commit()
    return {'items':[view(r) for r in rows[:50]],'has_more':len(rows)>50}

@router.patch('/assistance/{request_id}')
def respond_assistance(request_id:UUID,body:AssistanceDecision,actor:Actor=Depends(current_actor),db:Session=Depends(get_db)):
    require_admin(actor)
    row=db.query(CommunityPost).filter(CommunityPost.id==request_id,CommunityPost.kind=='ASSISTANCE').with_for_update().one_or_none()
    if not row:raise HTTPException(404,'Request not found')
    if row.version!=body.expected_version:raise HTTPException(409,'Request changed; reload')
    row.content_encrypted=pack({**unpack(row.content_encrypted),'response':body.response});row.completed=body.completed;row.version+=1
    audit(db,actor,'ASSISTANCE_RESPONDED',row.id);db.commit();return view(row)
