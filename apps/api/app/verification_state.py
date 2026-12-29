"""Account approval is independent of email verification, membership and permissions."""
from .models import AuditLog, RoleGrant
from . import security_policy as policy
ACTIONS = ('ACCOUNT_VERIFICATION_PENDING', 'ACCOUNT_VERIFICATION_APPROVED', 'ACCOUNT_VERIFICATION_REJECTED', 'ACCOUNT_VERIFICATION_REVOKED')

def latest(db, user_id):
    return db.query(AuditLog).filter(AuditLog.target_id == str(user_id), AuditLog.action.in_(ACTIONS)).order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).first()

def states(db, user_ids):
    ids = list(user_ids)
    if not ids:
        return {}
    latest_rows = {}
    for row in db.query(AuditLog).filter(AuditLog.target_id.in_([str(i) for i in ids]), AuditLog.action.in_(ACTIONS)).order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).all():
        latest_rows.setdefault(row.target_id, row)
    legacy = {user_id for (user_id,) in db.query(RoleGrant.user_id).filter(RoleGrant.user_id.in_(ids)).distinct().all()}
    owner = policy.owner_id(db)
    result = {}
    for user_id in ids:
        row = latest_rows.get(str(user_id))
        if str(user_id) == owner:
            status = 'VERIFIED'
        elif row:
            status = 'VERIFIED' if row.action == ACTIONS[1] else 'REJECTED' if row.action == ACTIONS[2] else 'PENDING'
        else:
            # Only pre-existing staff can take this path; registration records PENDING.
            status = 'VERIFIED' if user_id in legacy else 'PENDING'
        result[user_id] = {'verification_status': status, 'verified': status == 'VERIFIED', 'review_id': str(row.id) if row else None}
    return result


def state(db, user_id):
    return states(db, [user_id])[user_id]

def retain_legacy_verification(db, actor, user_id):
    """Removing an existing staff role must not erase its grandfathered account status."""
    if latest(db, user_id) is None and state(db, user_id)['verified']:
        policy.event(db, actor, 'ACCOUNT_VERIFICATION_APPROVED', user_id, {'source': 'existing_staff_status_retained'})
