from test_endpoints import context
from datetime import datetime,timedelta,timezone

def test_donor_consent_and_request_ownership(context):
    c,h,w,_,_=context
    profile={"expected_version":0,"details":{"full_name":"Synthetic donor","phone":"01700000009","blood_group":"B+","donor_area":"Uttara","consent":True}}
    assert c.put('/api/v1/self/profile',json=profile).status_code==200
    assert c.get('/api/v1/blood/donors').json()['items']==[]
    profile['expected_version']=1;profile['details']['donor_listed']=True
    assert c.put('/api/v1/self/profile',json=profile).status_code==200
    donor=c.get('/api/v1/blood/donors?group=B%2B&area=uttara').json()['items'][0]
    assert 'phone' not in donor
    assert c.get('/api/v1/blood/donors/'+donor['id']+'/contact').json()['phone']
    body=dict(blood_group='B+',area='Uttara',hospital='Synthetic hospital',units=2,needed_at=(datetime.now(timezone.utc)+timedelta(days=1)).isoformat(),patient_initials='AB',contact_name='Synthetic contact',relationship='Brother',phone='01700000009',consent=True)
    response=c.post('/api/v1/blood/requests',json=body)
    assert response.status_code==201,response.text
    row=response.json()
    assert c.post('/api/v1/blood/requests',json=body).status_code==409
    assert 'phone' not in c.get('/api/v1/blood/requests').json()['items'][0]
    h['actor']=w['outsider']
    assert c.patch('/api/v1/blood/requests/'+row['id'],json={'expected_version':1,'status':'FULFILLED'}).status_code==404
    h['actor']=w['editor']
    assert c.patch('/api/v1/blood/requests/'+row['id'],json={'expected_version':1,'status':'FULFILLED'}).status_code==200
    assert c.get('/api/v1/blood/requests').json()['items']==[]
    profile['expected_version']=2;profile['details']['donor_listed']=False
    assert c.put('/api/v1/self/profile',json=profile).status_code==200
    assert c.get('/api/v1/blood/donors/'+donor['id']+'/contact').status_code==404
