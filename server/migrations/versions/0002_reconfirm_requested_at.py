"""order_confirmations.reconfirm_requested_at

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-21 20:00:00
"""
from alembic import op
import sqlalchemy as sa

revision = '0002'
down_revision = '0001'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        'order_confirmations',
        sa.Column('reconfirm_requested_at', sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('order_confirmations', 'reconfirm_requested_at')
