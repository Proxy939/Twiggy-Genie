"""user_profiles.phone and dishes.embedding

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-22 10:00:00
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '0003'
down_revision = '0002'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('user_profiles', sa.Column('phone', sa.String(13), nullable=True))
    op.add_column('dishes', sa.Column('embedding', postgresql.ARRAY(sa.REAL()), nullable=True))


def downgrade() -> None:
    op.drop_column('dishes', 'embedding')
    op.drop_column('user_profiles', 'phone')
