from datetime import datetime,timedelta,timezone
from test_endpoints import context
from app.models import CommunityPost

def test_publications_authorization_visibility_and_conflict(context):
    client,holder,who,*_=context
    body={"kind":"ANNOUNCEMENT","title":"Synthetic announcement","description":"Private publication body","published":False}
    assert client.post('/api/v1/community/manage',json=body).status_code==403
    assert client.get('/api/v1/community/manage').status_code==403
    holder['actor']=who['admin']
    created=client.post('/api/v1/community/manage',json=body)
    assert created.status_code==201,created.text
    item=created.json()
    assert client.get('/api/v1/community').json()['items']==[]
    assert client.put('/api/v1/community/manage/'+item['id'],json={**body,'published':True,'expected_version':1}).status_code==200
    assert client.put('/api/v1/community/manage/'+item['id'],json={**body,'expected_version':1}).status_code==409
    holder['actor']=who['viewer']
    feed=client.get('/api/v1/community').json()
    assert len(feed['items'])==1 and not feed['can_manage']
    assert feed['items'][0]['title']==body['title']
    holder['actor']=who['admin']
    expired={**body,'published':True,'expires_at':(datetime.now(timezone.utc)-timedelta(days=1)).isoformat()}
    assert client.post('/api/v1/community/manage',json=expired).status_code==201
    assert len(client.get('/api/v1/community').json()['items'])==1
    scheduled={**body,'published':True,'starts_at':(datetime.now(timezone.utc)+timedelta(days=1)).isoformat()}
    assert client.post('/api/v1/community/manage',json=scheduled).status_code==201
    assert len(client.get('/api/v1/community').json()['items'])==1
    assert client.post('/api/v1/community/manage',json={**body,'link':'javascript:alert(1)'}).status_code==422
    assert client.post('/api/v1/community/manage',json={**body,'kind':'EVENT'}).status_code==422
    with holder['session_factory']() as db:
        assert body['description'] not in db.query(CommunityPost).first().content_encrypted

def test_private_tasks_owner_isolation_and_conflicts(context):
    client,holder,who,*_=context
    created=client.post('/api/v1/community/tasks',json={'title':'Synthetic owner task'})
    assert created.status_code==201,created.text
    item=created.json()
    assert client.get('/api/v1/community').json()['items']==[]
    holder['actor']=who['admin']
    assert client.get('/api/v1/community/tasks').json()['items']==[]
    assert client.patch('/api/v1/community/tasks/'+item['id'],json={'expected_version':1,'completed':True}).status_code==404
    holder['actor']=who['editor']
    assert client.patch('/api/v1/community/tasks/'+item['id'],json={'expected_version':1,'completed':True}).status_code==200
    assert client.patch('/api/v1/community/tasks/'+item['id'],json={'expected_version':1,'completed':False}).status_code==409
    assert client.patch('/api/v1/community/tasks/'+item['id'],json={'expected_version':2,'completed':True,'archived':True}).status_code==200
    assert client.get('/api/v1/community/tasks').json()['items']==[]
