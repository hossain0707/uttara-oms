from datetime import date,timedelta
from test_endpoints import context
from app.models import PersonalReport,CommunityPost
from app.routes.personal import unpack

def setup(c):
    assert c.put('/api/v1/self/profile',json={'expected_version':0,'details':{'full_name':'Synthetic Daily Owner','consent':True}}).status_code==200

def test_daily_autosave_midnight_and_legacy_bypass(context,monkeypatch):
    c,h,w,*_=context;setup(c)
    clock={'day':date(2026,12,28)}
    monkeypatch.setattr('app.routes.personal.report_day',lambda:clock['day'])
    body={'entry':{'day':'2026-12-28','prayers':1,'notes':'Private day'},'expected_version':0,'consent':True,'completed':False}
    first=c.put('/api/v1/self/reports/daily',json=body)
    assert first.status_code==200,first.text
    assert first.json()['daily_states']['2026-12-28']['completed'] is False
    for version in range(1,7):
        r=c.put('/api/v1/self/reports/daily',json={**body,'entry':{**body['entry'],'notes':str(version)},'expected_version':version,'completed':True})
        assert r.status_code==200,r.text
    assert c.put('/api/v1/self/reports/daily',json={**body,'expected_version':1}).status_code==409
    clock['day']+=timedelta(days=1)
    r=c.get('/api/v1/self/reports').json()['items'][0]
    assert r['daily_states']['2026-12-28']['completed'] and r['daily_states']['2026-12-28']['locked']
    assert c.put('/api/v1/self/reports/daily',json={**body,'expected_version':7}).status_code==409
    legacy={'month':'2026-12-01','expected_version':7,'consent':True,'entries':[{'day':'2026-12-28','notes':'bypass'}]}
    assert c.put('/api/v1/self/reports',json=legacy).status_code==409
    assert c.put('/api/v1/self/reports',json={**legacy,'entries':[]}).status_code==409
    assert c.put('/api/v1/self/reports',json={**legacy,'entries':r['entries'],'summary':'Monthly reflection'}).status_code==200
    h['actor']=w['outsider'];assert c.get('/api/v1/self/reports').json()['items']==[]

def test_unsaved_draft_completes_by_server_time_without_scheduler(context,monkeypatch):
    c,h,w,*_=context;setup(c)
    monkeypatch.setattr('app.routes.personal.report_day',lambda:date(2026,12,28))
    r=c.put('/api/v1/self/reports/daily',json={'entry':{'day':'2026-12-28','prayers':0},'expected_version':0,'consent':True})
    assert r.status_code==200,r.text
    assert not r.json()['daily_states']['2026-12-28']['completed']
    monkeypatch.setattr('app.routes.personal.report_day',lambda:date(2026,12,29))
    viewed=c.get('/api/v1/self/reports').json()['items'][0]
    assert viewed['daily_states']['2026-12-28']['completed'] and viewed['daily_states']['2026-12-28']['locked']
    with h['session_factory']() as db:
        row=db.query(PersonalReport).one()
        assert unpack(row.content_encrypted)['daily_states']['2026-12-28']['completed'] is False
        # Completion derives from server time: a sleeping free instance cannot skip it.
        assert 'prayers' not in row.content_encrypted

def test_daily_consent_and_future_dates(context,monkeypatch):
    c,*_=context;setup(c)
    monkeypatch.setattr('app.routes.personal.report_day',lambda:date(2026,12,28))
    base={'entry':{'day':'2026-12-28','prayers':5},'expected_version':0,'consent':True}
    assert c.put('/api/v1/self/reports/daily',json={**base,'consent':False}).status_code==422
    assert c.put('/api/v1/self/reports/daily',json={**base,'entry':{'day':'2026-12-29'}}).status_code==409
    assert c.put('/api/v1/self/reports/daily',json={**base,'user_id':'someone-else'}).status_code==422

def test_assistance_privacy_and_privileged_review(context):
    c,h,w,*_=context
    body={'category':'Medical assistance','title':'Synthetic help','description':'Please contact me about a camp','phone':'01700000001','consent':True}
    r=c.post('/api/v1/community/assistance',json=body);assert r.status_code==201,r.text
    item=r.json();assert 'phone' in item
    assert c.get('/api/v1/community').json()['items']==[]
    h['actor']=w['outsider'];assert c.get('/api/v1/community/assistance').json()['items']==[]
    assert c.get('/api/v1/community/assistance/manage').status_code==403
    response={'expected_version':1,'completed':True,'response':'Camp information provided'}
    assert c.patch('/api/v1/community/assistance/'+item['id'],json=response).status_code==403
    h['actor']=w['admin'];assert len(c.get('/api/v1/community/assistance/manage').json()['items'])==1
    assert c.patch('/api/v1/community/assistance/'+item['id'],json=response).status_code==200
    assert c.patch('/api/v1/community/assistance/'+item['id'],json=response).status_code==409
    with h['session_factory']() as db:assert body['description'] not in db.query(CommunityPost).one().content_encrypted
