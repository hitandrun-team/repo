"""add_cascade_delete_to_career_fks

Revision ID: g7h8i9j0k1l2
Revises: f6a7b8c9d0e1
Create Date: 2026-11-15 00:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = 'g7h8i9j0k1l2'
down_revision: Union[str, Sequence[str], None] = 'f6a7b8c9d0e1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # careers 직접 참조 테이블
    op.drop_constraint('career_saves_career_id_fkey', 'career_saves', type_='foreignkey')
    op.create_foreign_key(None, 'career_saves', 'careers', ['career_id'], ['id'], ondelete='CASCADE')

    op.drop_constraint('career_seasons_career_id_fkey', 'career_seasons', type_='foreignkey')
    op.create_foreign_key(None, 'career_seasons', 'careers', ['career_id'], ['id'], ondelete='CASCADE')

    op.drop_constraint('career_purchases_career_id_fkey', 'career_purchases', type_='foreignkey')
    op.create_foreign_key(None, 'career_purchases', 'careers', ['career_id'], ['id'], ondelete='CASCADE')

    op.drop_constraint('contracts_career_id_fkey', 'contracts', type_='foreignkey')
    op.create_foreign_key(None, 'contracts', 'careers', ['career_id'], ['id'], ondelete='CASCADE')

    # career_seasons 참조 테이블
    op.drop_constraint('season_awards_career_season_id_fkey', 'season_awards', type_='foreignkey')
    op.create_foreign_key(None, 'season_awards', 'career_seasons', ['career_season_id'], ['id'], ondelete='CASCADE')

    op.drop_constraint('season_batting_stats_career_season_id_fkey', 'season_batting_stats', type_='foreignkey')
    op.create_foreign_key(None, 'season_batting_stats', 'career_seasons', ['career_season_id'], ['id'], ondelete='CASCADE')

    op.drop_constraint('season_pitching_stats_career_season_id_fkey', 'season_pitching_stats', type_='foreignkey')
    op.create_foreign_key(None, 'season_pitching_stats', 'career_seasons', ['career_season_id'], ['id'], ondelete='CASCADE')


def downgrade() -> None:
    op.drop_constraint('season_pitching_stats_career_seasons_id_fkey', 'season_pitching_stats', type_='foreignkey')
    op.create_foreign_key(None, 'season_pitching_stats', 'career_seasons', ['career_season_id'], ['id'])

    op.drop_constraint('season_batting_stats_career_seasons_id_fkey', 'season_batting_stats', type_='foreignkey')
    op.create_foreign_key(None, 'season_batting_stats', 'career_seasons', ['career_season_id'], ['id'])

    op.drop_constraint('season_awards_career_seasons_id_fkey', 'season_awards', type_='foreignkey')
    op.create_foreign_key(None, 'season_awards', 'career_seasons', ['career_season_id'], ['id'])

    op.drop_constraint('contracts_careers_id_fkey', 'contracts', type_='foreignkey')
    op.create_foreign_key(None, 'contracts', 'careers', ['career_id'], ['id'])

    op.drop_constraint('career_purchases_careers_id_fkey', 'career_purchases', type_='foreignkey')
    op.create_foreign_key(None, 'career_purchases', 'careers', ['career_id'], ['id'])

    op.drop_constraint('career_seasons_careers_id_fkey', 'career_seasons', type_='foreignkey')
    op.create_foreign_key(None, 'career_seasons', 'careers', ['career_id'], ['id'])

    op.drop_constraint('career_saves_careers_id_fkey', 'career_saves', type_='foreignkey')
    op.create_foreign_key(None, 'career_saves', 'careers', ['career_id'], ['id'])
