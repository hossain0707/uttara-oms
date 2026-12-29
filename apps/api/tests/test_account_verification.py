"""Approval, privilege separation and notification isolation with synthetic accounts."""
import uuid
from test_endpoints import context, registration_claims, real_auth
from app.models import AppUser, AuditLog, RoleGrant, CommunityPost
from app.verification_state import state
from app import security_policy as policy

def pending(holder, admin):
    with holder['session_factory']() as db:
        u = AppUser(auth_sub=str(uuid.uuid4()), email='new@example.invalid', active=True)
        db.add(u); db.flush()
        db.add(AuditLog(actor_id=u.id, action='ACCOUNT_VERIFICATION_PENDING', target_id=str(u.id), detail='New registration'))
        db.commit()
        return u

def test_approval_does_not_grant_roles_and_has_private_notifications(context):
    c,h,w,*_ = context
    u = pending(h,w['admin'])
    h['actor'] = w['admin']
    rows=c.get('/api/v1/verification/accounts').json()
    item=next(x for x in rows['items'] if x['id']==str(u.id))
    assert rows['counts']['PENDING']==1 and not item['verified']
    path=f'/api/v1/verification/accounts/{u.id}/review'
    data={'decision':'APPROVE','expected_review_id':item['review_id']}
    assert c.post(path,json=data).json()['verified'] is True
    assert c.post(path,json=data).status_code==409
    with h['session_factory']() as db:
        assert db.query(RoleGrant).filter(RoleGrant.user_id==u.id).count()==0
        assert db.query(AuditLog).filter(AuditLog.action=='ACCOUNT_VERIFICATION_APPROVED',AuditLog.target_id==str(u.id)).count()==1
        n=db.query(CommunityPost).filter(CommunityPost.recipient_id==u.id).one()
        assert not n.published and 'verified' not in n.content_encrypted
    # A different account cannot read or dismiss this private notification.
    assert c.get('/api/v1/verification/me').json()['notices']==[]
    assert c.post(f'/api/v1/verification/notices/{n.id}/read').status_code==404
    from app.auth import Actor
    h['actor']=Actor(u.id,u.email,[],False,False,'VERIFIED')
    notice=c.get('/api/v1/verification/me').json()['notices'][0]
    assert 'verified' in notice['message']
    assert c.post(f'/api/v1/verification/notices/{n.id}/read').status_code==200
    assert c.get('/api/v1/verification/me').json()['notices']==[]

def test_scope_owner_self_suspension_and_revoke_guards(context):
    c,h,w,*_ = context
    u=pending(h,w['admin'])
    path=f'/api/v1/verification/accounts/{u.id}/review'
    with h['session_factory']() as db:info=state(db,u.id)
    body={'decision':'APPROVE','expected_review_id':info['review_id']}
    h['actor']=w['reviewer']
    assert c.get('/api/v1/verification/accounts').status_code==403
    assert c.post(path,json=body).status_code==403
    h['actor']=w['admin']
    assert c.post(f'/api/v1/verification/accounts/{w["admin"].id}/review',json={'decision':'REVOKE'}).status_code==403
    with h['session_factory']() as db:
        policy.event(db,w['admin'],'MASTER_OWNER_CONFIGURED',u.id,{})
        db.commit()
    assert c.post(path,json=body).status_code==403
    with h['session_factory']() as db:
        policy.event(db,w['admin'],'MASTER_OWNER_CONFIGURED',w['admin'].id,{})
        db.get(AppUser,u.id).active=False;db.commit()
    assert c.post(path,json=body).status_code==409
    with h['session_factory']() as db:db.get(AppUser,u.id).active=True;db.commit()
    approved=c.post(path,json=body).json()
    revoked=c.post(path,json={'decision':'REVOKE','expected_review_id':approved['review_id']})
    assert revoked.status_code==200 and revoked.json()['verification_status']=='PENDING'
    rejected=c.post(path,json={'decision':'REJECT','expected_review_id':revoked.json()['review_id']})
    assert rejected.json()['verification_status']=='REJECTED'

def test_pending_registration_cannot_activate_injected_roles(context,monkeypatch):
    claims=registration_claims()
    c,h,headers=real_auth(context,monkeypatch,claims)
    assert c.post('/api/v1/account/register',headers=headers).status_code==200
    assert c.post('/api/v1/account/register',headers=headers).status_code==200
    info=c.get('/api/v1/me',headers=headers).json()
    assert info['roles']==[] and info['verification_status']=='PENDING'
    assert c.get('/api/v1/self/profile',headers=headers).status_code==200
    with h['session_factory']() as db:
        u=db.query(AppUser).filter(AppUser.auth_sub==claims['sub']).one()
        assert db.query(AuditLog).filter(AuditLog.action=='ACCOUNT_VERIFICATION_PENDING',AuditLog.target_id==str(u.id)).count()==1
        db.add(RoleGrant(user_id=u.id,role='THANA_ADMIN'));db.commit()
    assert c.get('/api/v1/me',headers=headers).json()['roles']==[]
    assert c.get('/api/v1/verification/accounts',headers=headers).status_code==403

def test_unregistered_or_pending_users_cannot_receive_role_grants(context):
    c,h,w,unit,*_=context
    u=pending(h,w['admin'])
    h['actor']=w['admin']
    req=c.post('/api/v1/access/requests',json={'auth_sub':u.auth_sub,'email':u.email,'role':'UNIT_EDITOR','scope_node_id':str(unit.id)}).json()
    h['actor']=w['admin2']
    assert c.post(f'/api/v1/access/requests/{req["id"]}/decision',json={'approve':True}).status_code==409
    with h['session_factory']() as db:assert not db.query(RoleGrant).filter(RoleGrant.user_id==u.id).first()

def test_review_details_allowlist_requires_profile_consent(context):
    from app.models import PersonalProfile
    from app.routes.personal import pack
    c,h,w,*_=context
    u=pending(h,w['admin'])
    with h['session_factory']() as db:
        db.add(PersonalProfile(user_id=u.id,details_encrypted=pack({'consent':True,'full_name':'Example','phone':'01700000001','current_address':'Public synthetic area','identity_number':'private-nid','books':[{'title':'Private book'}]})))
        db.commit()
    h['actor']=w['admin']
    result=c.get(f'/api/v1/verification/accounts/{u.id}').json()
    assert result['details']['phone']=='01700000001'
    assert 'private-nid' not in str(result) and 'Private book' not in str(result)
    with h['session_factory']() as db:db.get(PersonalProfile,u.id).details_encrypted=pack({'consent':False,'phone':'01700000001'});db.commit()
    assert c.get(f'/api/v1/verification/accounts/{u.id}').json()['details']=={}

def test_new_registration_notifies_admins_once(context,monkeypatch):
    c,h,w,*_=context
    with h['session_factory']() as db:
        db.add(RoleGrant(user_id=w['admin'].id,role='THANA_ADMIN'));db.commit()
    claims=registration_claims();c,h,headers=real_auth(context,monkeypatch,claims)
    for _ in range(2):assert c.post('/api/v1/account/register',headers=headers).status_code==200
    with h['session_factory']() as db:
        assert db.query(CommunityPost).filter(CommunityPost.recipient_id==w['admin'].id,CommunityPost.kind=='NOTICE').count()==1

def test_concurrent_reviews_apply_once(context):
    import os
    import pytest
    from concurrent.futures import ThreadPoolExecutor
    from fastapi import HTTPException
    from app.routes.verification import review, Review
    if not os.environ.get('TEST_DATABASE_URL'):pytest.skip('Independent row-lock concurrency requires PostgreSQL')
    _,h,w,*_=context
    u=pending(h,w['admin'])
    with h['session_factory']() as db:expected=state(db,u.id)['review_id']
    def apply():
        with h['session_factory']() as db:
            try:review(u.id,Review(decision='APPROVE',expected_review_id=expected),w['admin'],db);return 200
            except HTTPException as e:db.rollback();return e.status_code
    with ThreadPoolExecutor(max_workers=2) as pool:assert sorted(pool.map(lambda _:apply(),range(2)))==[200,409]
