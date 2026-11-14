"""add_stats_columns_to_career_seasons

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-11-10 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = 'd4e5f6a7b8c9'
down_revision: Union[str, Sequence[str], None] = 'c3d4e5f6a7b8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('career_seasons', sa.Column('postseason', sa.Boolean(), nullable=True, server_default='false'))
    op.add_column('career_seasons', sa.Column('salary', sa.Integer(), nullable=True, server_default='0'))
    op.add_column('career_seasons', sa.Column('rank', sa.Integer(), nullable=True))
    op.add_column('career_seasons', sa.Column('injury_count', sa.Integer(), nullable=True, server_default='0'))
    op.add_column('career_seasons', sa.Column('games_missed', sa.Integer(), nullable=True, server_default='0'))

    op.alter_column('career_seasons', 'postseason', nullable=False)
    op.alter_column('career_seasons', 'salary', nullable=False)
    op.alter_column('career_seasons', 'injury_count', nullable=False)
    op.alter_column('career_seasons', 'games_missed', nullable=False)


def downgrade() -> None:
    op.drop_column('career_seasons', 'games_missed')
    op.drop_column('career_seasons', 'injury_count')
    op.drop_column('career_seasons', 'rank')
    op.drop_column('career_seasons', 'salary')
    op.drop_column('career_seasons', 'postseason')
