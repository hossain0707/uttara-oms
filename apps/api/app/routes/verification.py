"""Scoped administrator account reviews using existing append-only audit storage."""
from uuid import UUID
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import Field
from ..auth import Actor, account_actor, current_actor
from ..database import get_db
from ..models import AppUser, AuditLog, PersonalProfile, CommunityPost
from ..schemas import InputModel
from ..policies import lock_organization
from .. import security_policy as policy
from ..verification_state import state, states
from .personal import unpack, pack

router = APIRouter(prefix='/verification', tags=['account verification'])

def notice(db, user_id, actor_id, message):
    db.add(CommunityPost(creator_id=actor_id, recipient_id=user_id, kind='NOTICE', content_encrypted=pack({'message': message}), published=False, archived=False, completed=False))

@router.get('/me')
def mine(actor: Actor = Depends(account_actor), db: Session = Depends(get_db)):
    rows = db.query(CommunityPost).filter(CommunityPost.recipient_id == actor.id, CommunityPost.kind == 'NOTICE', CommunityPost.archived.is_(False), CommunityPost.completed.is_(False)).order_by(CommunityPost.created_at.desc()).limit(10).all()
    return {**state(db, actor.id), 'notices': [{'id': str(r.id), 'message': unpack(r.content_encrypted).get('message', '')} for r in rows]}

@router.post('/notices/{notice_id}/read')
def read_notice(notice_id: UUID, actor: Actor = Depends(account_actor), db: Session = Depends(get_db)):
    row = db.query(CommunityPost).filter(CommunityPost.id == notice_id, CommunityPost.recipient_id == actor.id, CommunityPost.kind == 'NOTICE').with_for_update().first()
    if not row: raise HTTPException(404, 'Notification not found')
    row.completed = True
    db.commit()
    return {'ok': True}

def admin(actor):
    if not any(role == 'THANA_ADMIN' and scope is None for role, scope in actor.grants):
        raise HTTPException(403, 'Thana administrator required')

@router.get('/accounts')
def accounts(q: str = Query('', max_length=100), status: str = Query('PENDING', pattern='^(ALL|PENDING|VERIFIED|REJECTED)$'), offset: int = Query(0, ge=0), actor: Actor = Depends(current_actor), db: Session = Depends(get_db)):
    admin(actor)
    items, counts = [], {'PENDING': 0, 'VERIFIED': 0, 'REJECTED': 0, 'SUSPENDED': 0}
    users = db.query(AppUser).order_by(AppUser.created_at.desc(), AppUser.id).all()
    verification = states(db, [u.id for u in users])
    profiles = {p.user_id:p for p in db.query(PersonalProfile).all()}
    for user in users:
        info = verification[user.id]
        counts[info['verification_status']] += 1
        if not user.active: counts['SUSPENDED'] += 1
        profile = profiles.get(user.id)
        details = unpack(profile.details_encrypted) if profile else {}
        name = details.get('full_name', '')
        if status != 'ALL' and info['verification_status'] != status: continue
        if q.casefold() not in (name + ' ' + user.email).casefold(): continue
        items.append({'id': str(user.id), 'name': name, 'email': user.email, 'active': user.active, 'created_at': user.created_at, 'category': details.get('category', ''), **info})
    return {'items': items[offset:offset+20], 'total': len(items), 'counts': counts}

class Review(InputModel):
    decision: Literal['APPROVE', 'REJECT', 'REVOKE']
    expected_review_id: UUID | None = None
    reason: str = Field('', max_length=200)

@router.post('/accounts/{user_id}/review')
def review(user_id: UUID, body: Review, actor: Actor = Depends(current_actor), db: Session = Depends(get_db)):
    admin(actor)
    lock_organization(db)
    user = db.query(AppUser).filter(AppUser.id == user_id).with_for_update().first()
    if not user: raise HTTPException(404, 'Account not found')
    if user.id == actor.id or policy.is_owner(db, user.id): raise HTTPException(403, 'Self-review and owner changes are prohibited')
    if not user.active: raise HTTPException(409, 'Suspended or deleted accounts must be managed separately')
    info = state(db, user.id)
    if info['review_id'] != (str(body.expected_review_id) if body.expected_review_id else None): raise HTTPException(409, 'Account review changed. Refresh before reviewing.')
    if (body.decision == 'REVOKE') != info['verified']: raise HTTPException(409, 'Choose an action matching the current verification state')
    action = {'APPROVE': 'APPROVED', 'REJECT': 'REJECTED', 'REVOKE': 'REVOKED'}[body.decision]
    policy.event(db, actor, 'ACCOUNT_VERIFICATION_' + action, user.id, {'decision': body.decision})
    message = {'APPROVE': 'Your account has been verified. Organizational permissions remain separately managed.', 'REJECT': 'Your account verification was declined. Contact your administrator.', 'REVOKE': 'Your account is waiting for administrator approval again.'}[body.decision]
    notice(db, user.id, actor.id, message + (' ' + body.reason.strip() if body.reason.strip() else ''))
    db.commit()
    return state(db, user.id)

@router.get('/accounts/{user_id}')
def account_details(user_id: UUID, actor: Actor = Depends(current_actor), db: Session = Depends(get_db)):
    admin(actor)
    user = db.get(AppUser, user_id)
    if not user: raise HTTPException(404, 'Account not found')
    profile = db.get(PersonalProfile, user_id)
    details = unpack(profile.details_encrypted) if profile else {}
    # Review does not disclose private reports, identity documents or learning goals.
    shared = {key: details.get(key, '') for key in ('full_name', 'phone', 'current_address', 'photo', 'category')} if details.get('consent') else {}
    policy.event(db, actor, 'ACCOUNT_VERIFICATION_DETAILS_READ', user_id, {})
    db.commit()
    return {'email': user.email, 'active': user.active, 'details': shared, **state(db, user_id)}
