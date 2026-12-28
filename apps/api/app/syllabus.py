"""Private syllabus assignments; existing encrypted profile storage, no new grants."""
import json
from pathlib import Path
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from typing import Literal
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy.orm import Session
from .auth import Actor, account_actor, current_actor
from .database import get_db
from .models import PersonalProfile, Member, AppUser
from .policies import is_thana_admin
from .schemas import InputModel
from .routes.personal import unpack, pack, lock_user, audit

CATALOG = json.loads((Path(__file__).parent / 'data/syllabus.json').read_text())
TRACKS = {t['id']: t for t in CATALOG['tracks']}
router = APIRouter(tags=['personal syllabus'])

class Settings(InputModel):
    education: Literal['', 'SECONDARY_OR_BELOW', 'HIGHER_SECONDARY_OR_ABOVE'] = ''
    stage: Literal['', 'CANDIDATE', 'EXISTING'] = ''
    higher_study: bool = False

class Setup(InputModel):
    expected_version: int = Field(ge=0)
    settings: Settings

class ManagedSetup(Setup):
    plan: Literal['AUTO','supporter','associate','worker','rukon-a','rukon-b','annual-a','annual','higher'] = 'AUTO'
    approve_local_plan: bool = False
    note: str = Field(default='', max_length=500)

class Progress(InputModel):
    expected_version: int = Field(ge=0)
    task_id: str = Field(max_length=100)
    count: int = Field(ge=0, le=100000)
    choice: str = Field(default='', max_length=200)


def state(row):
    return unpack(row.goals_encrypted).get('syllabus', {}) if row else {}


def resolved(db, row):
    s = state(row)
    details = unpack(row.details_encrypted) if row else {}
    linked = db.get(Member, row.member_id) if row and row.member_id else None
    category = linked.category if linked else details.get('category', '')
    managed = s.get('managed', {})
    settings = managed.get('settings') or s.get('settings', {})
    stage = 'EXISTING' if category == 'RUKON' else ('CANDIDATE' if settings.get('stage') == 'CANDIDATE' or details.get('candidate_since') else '')
    education = settings.get('education', '')
    missing = []
    plan = managed.get('plan', 'AUTO')
    # An approved override is invalidated on a membership-category change.
    if managed.get('category') != category:
        plan = 'AUTO'
        settings = {**managed.get('settings', {}), **s.get('settings', {})}
        education = settings.get('education', '')
        stage = 'EXISTING' if category == 'RUKON' else ('CANDIDATE' if settings.get('stage') == 'CANDIDATE' or details.get('candidate_since') else '')
    if plan == 'AUTO':
        if not category:
            missing.append('category')
            plan = ''
        elif stage == 'CANDIDATE' or category == 'RUKON':
            if not education: missing.append('education')
            if not stage: missing.append('stage')
            plan = ('annual-a' if education == 'SECONDARY_OR_BELOW' else 'annual') if stage == 'EXISTING' else ('rukon-a' if education == 'SECONDARY_OR_BELOW' else 'rukon-b')
        else:
            plan = {'SUPPORTER':'supporter','ASSOCIATE':'associate','WORKER':'worker'}.get(category, '')
            if not plan: missing.append('category')
    if missing: plan = ''
    track = TRACKS.get(plan)
    local_approved = bool(track and not track['published'] and managed.get('approve_local_plan') and managed.get('category') == category and managed.get('approved_plan') == plan)
    year = datetime.now(timezone.utc).astimezone(ZoneInfo('Asia/Dhaka')).year
    active_progress = {}
    if track:
        for task in track['requirements'] + (TRACKS['higher']['requirements'] if settings.get('higher_study') and plan != 'higher' else []):
            key = (str(year)+':' if track['annual'] and not task['id'].startswith(('read:higher:', 'higher:')) else '') + task['id']
            active_progress[task['id']] = s.get('progress', {}).get(key, {'count':0,'choice':''})
    return {'version':row.version if row else 0,'category':category,'category_source':'official' if linked else 'self-reported','settings':settings,'stage':stage,'plan':plan,'missing':missing,'local_approved':local_approved,'assignment_mode':managed.get('plan','AUTO') if managed.get('category') == category else 'AUTO','managed':bool(managed and managed.get('category') == category),'progress':active_progress,'year':year,'higher_study':settings.get('higher_study',False),'note':managed.get('note','') if managed.get('category') == category else ''}


def save_state(db, row, value):
    goals = unpack(row.goals_encrypted)
    goals['syllabus'] = value
    row.goals_encrypted = pack(goals)
    row.version += 1
    row.updated_at = datetime.now(timezone.utc)


def checked_row(db, user_id, version):
    lock_user(db, user_id)
    row = db.get(PersonalProfile, user_id)
    if not row or not unpack(row.details_encrypted).get('consent'):
        raise HTTPException(422, 'Save profile and consent before setting up a syllabus')
    if row.version != version:
        raise HTTPException(409, 'Profile or syllabus changed; reload before saving')
    return row

@router.get('/self/syllabus/catalog')
def catalog(actor: Actor = Depends(account_actor)):
    return CATALOG

@router.get('/self/syllabus')
def own(actor: Actor = Depends(account_actor), db: Session = Depends(get_db)):
    return resolved(db, db.get(PersonalProfile, actor.id))

@router.put('/self/syllabus')
def setup(body: Setup, actor: Actor = Depends(account_actor), db: Session = Depends(get_db)):
    row = checked_row(db, actor.id, body.expected_version)
    s = state(row)
    s['settings'] = body.settings.model_dump()
    save_state(db, row, s)
    audit(db, actor, 'SELF_SYLLABUS_SETUP', actor.id)
    db.commit()
    return resolved(db, row)

@router.put('/self/syllabus/progress')
def progress(body: Progress, actor: Actor = Depends(account_actor), db: Session = Depends(get_db)):
    row = checked_row(db, actor.id, body.expected_version)
    view = resolved(db, row)
    ids = [view['plan']] + (['higher'] if view['higher_study'] else [])
    found = next(((t,r) for tid in ids if (t:=TRACKS.get(tid)) for r in t['requirements'] if r['id']==body.task_id), None)
    if not found: raise HTTPException(422, 'Choose a task in your current syllabus')
    track, task = found
    urls = {b['url'] for b in task['books']}
    if body.choice and body.choice not in urls: raise HTTPException(422, 'Choose a listed reading alternative')
    if len(urls)>1 and body.count and not body.choice: raise HTTPException(422, 'Choose one reading alternative first')
    if body.count > task['target']: raise HTTPException(422, 'Progress exceeds this task target')
    s = state(row)
    key = (str(view['year'])+':' if track['annual'] else '')+body.task_id
    s.setdefault('progress', {})[key] = {'count':body.count,'choice':body.choice,'saved_at':datetime.now(timezone.utc).isoformat()}
    save_state(db, row, s)
    audit(db, actor, 'SELF_SYLLABUS_PROGRESS', actor.id)
    db.commit()
    return resolved(db, row)

@router.get('/access/personal/{user_id}/syllabus')
def managed_get(user_id:UUID, actor:Actor=Depends(current_actor), db:Session=Depends(get_db)):
    if not is_thana_admin(actor):raise HTTPException(403, 'Thana administrator required')
    if not db.get(AppUser,user_id):raise HTTPException(404, 'Account not found')
    row=db.get(PersonalProfile,user_id)
    view=resolved(db,row)
    view['progress']={}  # Assignment rights do not grant private learning/report access.
    return view

@router.put('/access/personal/{user_id}/syllabus')
def managed_save(user_id:UUID, body:ManagedSetup, actor:Actor=Depends(current_actor), db:Session=Depends(get_db)):
    if not is_thana_admin(actor):raise HTTPException(403, 'Thana administrator required')
    row=checked_row(db,user_id,body.expected_version)
    view=resolved(db,row)
    if body.plan in ('rukon-a','rukon-b','annual-a','annual') and not body.settings.education:
        raise HTTPException(422,'Select the education level')
    if body.settings.stage == 'EXISTING' and view['category'] != 'RUKON':
        raise HTTPException(422, 'Annual study requires Rukon membership status')
    if view['category'] == 'RUKON' and body.settings.stage == 'CANDIDATE':
        raise HTTPException(422, 'Existing Rukons use annual study')
    expected = ('annual-a' if body.settings.education=='SECONDARY_OR_BELOW' else 'annual') if body.settings.stage=='EXISTING' or view['category']=='RUKON' else ('rukon-a' if body.settings.education=='SECONDARY_OR_BELOW' else 'rukon-b')
    if body.plan in ('rukon-a','rukon-b','annual-a','annual') and body.plan!=expected:
        raise HTTPException(422,'Plan does not match education and study stage')
    category_plan = {'SUPPORTER':'supporter','ASSOCIATE':'associate','WORKER':'worker'}.get(view['category'],'')
    appropriate = expected if view['category']=='RUKON' or body.settings.stage=='CANDIDATE' else category_plan
    if body.plan != 'AUTO' and body.plan != appropriate:
        raise HTTPException(422, 'Plan does not match this person’s category and study stage')
    s=state(row)
    s['managed']={'category':view['category'],'settings':body.settings.model_dump(),'plan':body.plan,'approve_local_plan':body.approve_local_plan,'approved_plan':body.plan if body.plan!='AUTO' else {'SUPPORTER':'supporter','ASSOCIATE':'associate'}.get(view['category'],''),'note':body.note,'by':str(actor.id)}
    save_state(db,row,s)
    audit(db,actor,'SYLLABUS_ASSIGNMENT_UPDATED',user_id)
    db.commit()
    result=resolved(db,row);result['progress']={}
    return result

@router.get('/reviews/learning')
def learning_reviews(actor:Actor=Depends(current_actor), db:Session=Depends(get_db)):
    rows=db.query(PersonalProfile).filter(PersonalProfile.reviewer_id==actor.id, PersonalProfile.user_id!=actor.id).all()
    items=[]
    for row in rows:
        if not unpack(row.details_encrypted).get('consent'): continue
        view=resolved(db,row)
        track=TRACKS.get(view['plan'])
        if not track: continue
        tasks=track['requirements']
        complete=sum(view['progress'].get(t['id'],{}).get('count',0)>=t['target'] for t in tasks)
        user=db.get(AppUser,row.user_id)
        items.append({'name':unpack(row.details_encrypted).get('full_name',''),'email':user.email if user else '', 'plan':track['name'],'completed':complete,'total':len(tasks),'year':view['year'] if track['annual'] else None})
    audit(db,actor,'ASSIGNED_LEARNING_REVIEW',actor.id)
    db.commit()
    return {'items':items}
