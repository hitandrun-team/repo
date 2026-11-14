"""add_code_to_teams_awards_champion_to_seasons

Revision ID: c3d4e5f6a7b8
Revises: b1c2d3e4f5a6
Create Date: 2026-11-10 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = 'c3d4e5f6a7b8'
down_revision: Union[str, Sequence[str], None] = 'b1c2d3e4f5a6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('teams', sa.Column('code', sa.String(length=50), nullable=True))
    op.create_unique_constraint('uq_teams_code', 'teams', ['code'])

    op.add_column('awards', sa.Column('code', sa.String(length=50), nullable=True))
    op.create_unique_constraint('uq_awards_code', 'awards', ['code'])

    op.add_column('career_seasons', sa.Column('is_champion', sa.Boolean(), nullable=True, server_default='false'))

    # 기존 데이터가 없다면 nullable → not null 전환
    op.execute("UPDATE teams SET code = id::text WHERE code IS NULL")
    op.execute("UPDATE awards SET code = id::text WHERE code IS NULL")
    op.alter_column('teams', 'code', nullable=False)
    op.alter_column('awards', 'code', nullable=False)
    op.alter_column('career_seasons', 'is_champion', nullable=False)


def downgrade() -> None:
    op.drop_column('career_seasons', 'is_champion')
    op.drop_constraint('uq_awards_code', 'awards', type_='unique')
    op.drop_column('awards', 'code')
    op.drop_constraint('uq_teams_code', 'teams', type_='unique')
    op.drop_column('teams', 'code')
