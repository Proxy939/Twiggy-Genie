"""order_items.added_by_user_id and group_messages

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-28 10:00:00
"""
from alembic import op
import sqlalchemy as sa

revision = '0004'
down_revision = '0003'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('order_items', sa.Column('added_by_user_id', sa.UUID(), nullable=True))
    op.create_foreign_key(
        op.f('fk_order_items_added_by_user_id_users'),
        'order_items', 'users', ['added_by_user_id'], ['id'], ondelete='SET NULL',
    )
    op.create_table('group_messages',
    sa.Column('id', sa.BigInteger(), sa.Identity(always=False), nullable=False),
    sa.Column('cart_id', sa.UUID(), nullable=False),
    sa.Column('author_id', sa.UUID(), nullable=True),
    sa.Column('body', sa.String(length=1000), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['cart_id'], ['carts.id'], name=op.f('fk_group_messages_cart_id_carts'), ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['author_id'], ['users.id'], name=op.f('fk_group_messages_author_id_users'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_group_messages'))
    )
    op.create_index('ix_group_messages_cart_id_id', 'group_messages', ['cart_id', 'id'], unique=False)


def downgrade() -> None:
    op.drop_index('ix_group_messages_cart_id_id', table_name='group_messages')
    op.drop_table('group_messages')
    op.drop_constraint(op.f('fk_order_items_added_by_user_id_users'), 'order_items', type_='foreignkey')
    op.drop_column('order_items', 'added_by_user_id')
