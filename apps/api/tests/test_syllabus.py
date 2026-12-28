"""Synthetic syllabus ownership, assignment, alternatives and compatibility checks."""
from test_endpoints import context
from app.models import PersonalProfile, Member
from app.routes.personal import unpack
from app.syllabus import TRACKS


def profile(c, category='SUPPORTER', **extra):
    return c.put('/api/v1/self/profile',json={'expected_version':0,'details':{'full_name':'Synthetic learner','category':category,'consent':True,**extra}})


def test_status_mapping_missing_education_and_progress(context):
    c,h,w,u,_=context
    assert profile(c,'RUKON').status_code==200
    s=c.get('/api/v1/self/syllabus').json()
    assert not s['plan'] and 'education' in s['missing']
    r=c.put('/api/v1/self/syllabus',json={'expected_version':1,'settings':{'education':'HIGHER_SECONDARY_OR_ABOVE'}})
    assert r.status_code==200,r.text
    s=r.json();assert s['plan']=='annual'
    r=c.put('/api/v1/self/syllabus/progress',json={'expected_version':s['version'],'task_id':'annual:verses','count':25})
    assert r.status_code==200,r.text
    assert r.json()['progress']['annual:verses']['count']==25
    assert c.put('/api/v1/self/syllabus/progress',json={'expected_version':s['version'],'task_id':'annual:verses','count':2}).status_code==409
    assert c.put('/api/v1/self/syllabus/progress',json={'expected_version':r.json()['version'],'task_id':'annual:verses','count':26}).status_code==422
    h['actor']=w['outsider'];assert c.get('/api/v1/self/syllabus').json()['progress']=={}
    assert c.get(f'/api/v1/access/personal/{w["editor"].id}/syllabus').status_code==403


def test_local_approval_and_old_assignment_preserves_syllabus(context):
    c,h,w,u,_=context
    assert profile(c).status_code==200
    s=c.get('/api/v1/self/syllabus').json();assert s['plan']=='supporter' and not s['local_approved']
    h['actor']=w['admin']
    r=c.put(f'/api/v1/access/personal/{w["editor"].id}/syllabus',json={'expected_version':1,'settings':{},'approve_local_plan':True})
    assert r.status_code==200,r.text
    assert r.json()['local_approved'] and r.json()['progress']=={}
    # Legacy clients assigning monthly report targets may not erase the new learning state.
    r=c.put(f'/api/v1/access/personal/{w["editor"].id}',json={'expected_version':2,'goals':[{'metric':'quran','target':10}]})
    assert r.status_code==200,r.text
    h['actor']=w['editor'];assert c.get('/api/v1/self/syllabus').json()['local_approved']
    # Profile category change invalidates a former local approval; learning remains stored.
    r=c.put('/api/v1/self/profile',json={'expected_version':3,'details':{'full_name':'Synthetic learner','category':'ASSOCIATE','consent':True}})
    assert r.status_code==200
    s=c.get('/api/v1/self/syllabus').json();assert s['plan']=='associate' and not s['local_approved']


def test_alternatives_ownership_and_encrypted_storage(context):
    c,h,w,u,_=context;assert profile(c,'WORKER').status_code==200
    task=next(t for t in TRACKS['worker']['requirements'] if t['id']=='choice:worker:0')
    body={'expected_version':1,'task_id':task['id'],'count':1}
    assert c.put('/api/v1/self/syllabus/progress',json=body).status_code==422
    assert c.put('/api/v1/self/syllabus/progress',json={**body,'choice':'https://evil.invalid'}).status_code==422
    r=c.put('/api/v1/self/syllabus/progress',json={**body,'choice':task['books'][0]['url']})
    assert r.status_code==200,r.text
    with h['session_factory']() as db:
        row=db.get(PersonalProfile,w['editor'].id)
        assert 'choice:worker' not in row.goals_encrypted
        assert unpack(row.goals_encrypted)['syllabus']['progress'][task['id']]['count']==1
    assert c.put('/api/v1/self/syllabus/progress',json={'expected_version':2,'task_id':'read:rukon-b:1786','count':1}).status_code==422


def test_candidate_settings_and_management_mismatch(context):
    c,h,w,u,_=context;assert profile(c,'WORKER').status_code==200
    r=c.put('/api/v1/self/syllabus',json={'expected_version':1,'settings':{'education':'SECONDARY_OR_BELOW','stage':'CANDIDATE'}})
    assert r.json()['plan']=='rukon-a'
    h['actor']=w['admin']
    bad={'expected_version':2,'settings':{'education':'SECONDARY_OR_BELOW','stage':'CANDIDATE'},'plan':'rukon-b'}
    assert c.put(f'/api/v1/access/personal/{w["editor"].id}/syllabus',json=bad).status_code==422


def test_catalog_requirements_have_unique_ids_and_correct_alternatives():
    for track in TRACKS.values():
        ids=[t['id'] for t in track['requirements']]
        assert len(ids)==len(set(ids))
        for t in track['requirements']:
            assert t['target']>=1
            assert len(t['books'])==len({b['url'] for b in t['books']})
    assert any(t['id']=='read:rukon-b:1786' for t in TRACKS['rukon-b']['requirements'])
    assert len(TRACKS['annual-a']['entries'])==16


def test_promotion_selects_annual_without_erasing_completed_candidate_work(context):
    c,h,w,u,_=context;assert profile(c,'WORKER').status_code==200
    r=c.put('/api/v1/self/syllabus',json={'expected_version':1,'settings':{'education':'SECONDARY_OR_BELOW','stage':'CANDIDATE'}})
    r=c.put('/api/v1/self/syllabus/progress',json={'expected_version':2,'task_id':'memorize:rukon-a:hadith','count':5})
    assert r.status_code==200
    # Category changes are independent of learning completion and retain the existing education choice.
    r=c.put('/api/v1/self/profile',json={'expected_version':3,'details':{'full_name':'Synthetic learner','category':'RUKON','consent':True}})
    assert r.status_code==200
    s=c.get('/api/v1/self/syllabus').json();assert s['plan']=='annual-a'
    with h['session_factory']() as db:
        stored=unpack(db.get(PersonalProfile,w['editor'].id).goals_encrypted)
        assert stored['syllabus']['progress']['memorize:rukon-a:hadith']['count']==5


def test_annual_progress_rollover_retains_history_and_private_reviewer_access(context,monkeypatch):
    from datetime import datetime, timezone
    import app.syllabus as syllabus
    class Clock(datetime):
        @classmethod
        def now(cls,tz=None):return datetime(2026,12,30,12,tzinfo=timezone.utc)
    monkeypatch.setattr(syllabus,'datetime',Clock)
    c,h,w,u,_=context;assert profile(c,'RUKON').status_code==200
    r=c.put('/api/v1/self/syllabus',json={'expected_version':1,'settings':{'education':'SECONDARY_OR_BELOW'}})
    r=c.put('/api/v1/self/syllabus/progress',json={'expected_version':2,'task_id':'annual:verses','count':15});assert r.status_code==200
    class NextYear(datetime):
        @classmethod
        def now(cls,tz=None):return datetime(2027,1,2,12,tzinfo=timezone.utc)
    monkeypatch.setattr(syllabus,'datetime',NextYear)
    s=c.get('/api/v1/self/syllabus').json();assert s['year']==2027 and s['progress']['annual:verses']['count']==0
    with h['session_factory']() as db:
        row=db.get(PersonalProfile,w['editor'].id)
        assert unpack(row.goals_encrypted)['syllabus']['progress']['2026:annual:verses']['count']==15
        row.reviewer_id=w['reviewer'].id;db.commit()
    h['actor']=w['admin'];assert c.get('/api/v1/reviews/learning').json()['items']==[]
    h['actor']=w['reviewer'];items=c.get('/api/v1/reviews/learning').json()['items'];assert len(items)==1 and 'progress' not in items[0] and 'phone' not in items[0]


def test_official_membership_wins_over_self_reported_category(context):
    from datetime import datetime,timezone
    c,h,w,u,_=context;assert profile(c,'SUPPORTER').status_code==200
    with h['session_factory']() as db:
        member=Member(member_number='SYN-LEARN-1',full_name='Synthetic official member',category='WORKER',org_node_id=u.id,consent_at=datetime.now(timezone.utc),consent_version='test')
        db.add(member);db.flush();db.get(PersonalProfile,w['editor'].id).member_id=member.id;db.commit()
    s=c.get('/api/v1/self/syllabus').json();assert s['category_source']=='official' and s['plan']=='worker'
    r=c.put('/api/v1/self/profile',json={'expected_version':1,'details':{'full_name':'Synthetic learner','category':'RUKON','consent':True}})
    assert r.status_code==200
    assert c.get('/api/v1/self/syllabus').json()['plan']=='worker'


def test_leader_cannot_assign_a_mismatched_category_plan(context):
    c,h,w,u,_=context;assert profile(c,'SUPPORTER').status_code==200
    h['actor']=w['admin']
    r=c.put(f'/api/v1/access/personal/{w["editor"].id}/syllabus',json={'expected_version':1,'settings':{},'plan':'worker'})
    assert r.status_code==422
