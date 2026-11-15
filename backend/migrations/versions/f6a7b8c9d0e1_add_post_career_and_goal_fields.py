"""add_post_career_and_goal_fields

Revision ID: f6a7b8c9d0e1
Revises: e5f6a7b8c9d0
Create Date: 2026-11-15 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = 'f6a7b8c9d0e1'
down_revision: Union[str, Sequence[str], None] = 'e5f6a7b8c9d0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('careers', sa.Column('post_career', sa.String(30), nullable=True))
    op.add_column('careers', sa.Column('post_career_chosen_at', sa.DateTime(), nullable=True))

    op.add_column('career_seasons', sa.Column('goal_code', sa.String(30), nullable=True))
    op.add_column('career_seasons', sa.Column('goal_bonus', sa.Integer(), nullable=True))
    op.add_column('career_seasons', sa.Column('goal_status', sa.String(20), nullable=True, server_default='none'))
    op.add_column('career_seasons', sa.Column('goal_paid', sa.Integer(), nullable=True, server_default='0'))

    op.alter_column('career_seasons', 'goal_status', nullable=False)
    op.alter_column('career_seasons', 'goal_paid', nullable=False)


def downgrade() -> None:
    op.drop_column('career_seasons', 'goal_paid')
    op.drop_column('career_seasons', 'goal_status')
    op.drop_column('career_seasons', 'goal_bonus')
    op.drop_column('career_seasons', 'goal_code')
    op.drop_column('careers', 'post_career_chosen_at')
    op.drop_column('careers', 'post_career')
