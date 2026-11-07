"""add_refresh_token_to_users

Revision ID: b1c2d3e4f5a6
Revises: 6fbd3e301438
Create Date: 2026-11-08 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = 'b1c2d3e4f5a6'
down_revision: Union[str, Sequence[str], None] = '6fbd3e301438'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('users', sa.Column('refresh_token', sa.String(length=512), nullable=True))


def downgrade() -> None:
    op.drop_column('users', 'refresh_token')
