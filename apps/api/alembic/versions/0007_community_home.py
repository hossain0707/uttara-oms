"""Shared community publications and owner-only tasks."""
from alembic import op
import sqlalchemy as sa
revision="0007_community_home"
down_revision="0006_blood_bank"
branch_labels=None
depends_on=None

def upgrade():
    op.create_table("community_posts",
        sa.Column("id",sa.Uuid(),primary_key=True),
        sa.Column("creator_id",sa.Uuid(),sa.ForeignKey("app_users.id"),nullable=False),
        sa.Column("recipient_id",sa.Uuid(),sa.ForeignKey("app_users.id")),
        sa.Column("kind",sa.String(16),nullable=False),
        sa.Column("content_encrypted",sa.Text(),nullable=False),
        sa.Column("published",sa.Boolean(),nullable=False),
        sa.Column("archived",sa.Boolean(),nullable=False),
        sa.Column("completed",sa.Boolean(),nullable=False),
        sa.Column("starts_at",sa.DateTime(timezone=True)),
        sa.Column("expires_at",sa.DateTime(timezone=True)),
        sa.Column("created_at",sa.DateTime(timezone=True),nullable=False),
        sa.Column("version",sa.Integer(),nullable=False))
    op.create_index("ix_community_kind_published","community_posts",["kind","published","archived"])
    op.create_index("ix_community_recipient","community_posts",["recipient_id"])
    if op.get_context().dialect.name=="postgresql":
        op.execute("ALTER TABLE community_posts ENABLE ROW LEVEL SECURITY")

def downgrade():
    op.drop_index("ix_community_recipient",table_name="community_posts")
    op.drop_index("ix_community_kind_published",table_name="community_posts")
    op.drop_table("community_posts")
