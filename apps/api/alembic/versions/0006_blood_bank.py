"""Consent-based blood donor directory and blood requests."""
from alembic import op
import sqlalchemy as sa
revision = "0006_blood_bank"
down_revision = "0005_personal_workspace"
branch_labels = None
depends_on = None

def upgrade():
    op.create_table("blood_requests",
        sa.Column("id",sa.Uuid(),primary_key=True),
        sa.Column("user_id",sa.Uuid(),sa.ForeignKey("app_users.id"),nullable=False),
        sa.Column("blood_group",sa.String(3),nullable=False),
        sa.Column("area",sa.String(160),nullable=False),
        sa.Column("content_encrypted",sa.Text(),nullable=False),
        sa.Column("status",sa.String(16),nullable=False),
        sa.Column("needed_at",sa.DateTime(timezone=True),nullable=False),
        sa.Column("created_at",sa.DateTime(timezone=True),nullable=False),
        sa.Column("version",sa.Integer(),nullable=False))
    op.create_index("ix_blood_requests_status_needed","blood_requests",["status","needed_at"])
    if op.get_context().dialect.name == "postgresql":
        op.execute("ALTER TABLE blood_requests ENABLE ROW LEVEL SECURITY")

def downgrade():
    op.drop_index("ix_blood_requests_status_needed",table_name="blood_requests")
    op.drop_table("blood_requests")
