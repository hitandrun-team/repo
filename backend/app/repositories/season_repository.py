from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.award import SeasonAward
from app.models.season import CareerSeason, SeasonBattingStats, SeasonPitchingStats


class SeasonRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_career_and_season_no(self, career_id: int, season_no: int) -> CareerSeason | None:
        result = await self.db.execute(
            select(CareerSeason).where(
                CareerSeason.career_id == career_id,
                CareerSeason.season_no == season_no,
            )
        )
        return result.scalar_one_or_none()

    async def get_all_by_career(self, career_id: int) -> list[CareerSeason]:
        result = await self.db.execute(
            select(CareerSeason)
            .where(CareerSeason.career_id == career_id)
            .options(
                selectinload(CareerSeason.batting_stats),
                selectinload(CareerSeason.pitching_stats),
                selectinload(CareerSeason.awards),
            )
            .order_by(CareerSeason.season_no)
        )
        return list(result.scalars().all())

    async def create_season(self, data: dict) -> CareerSeason:
        season = CareerSeason(**data)
        self.db.add(season)
        await self.db.flush()
        await self.db.refresh(season)
        return season

    async def create_batting_stats(self, career_season_id: int, split: str, data: dict) -> SeasonBattingStats:
        stats = SeasonBattingStats(career_season_id=career_season_id, split=split, **data)
        self.db.add(stats)
        await self.db.flush()
        return stats

    async def create_pitching_stats(self, career_season_id: int, split: str, data: dict) -> SeasonPitchingStats:
        stats = SeasonPitchingStats(career_season_id=career_season_id, split=split, **data)
        self.db.add(stats)
        await self.db.flush()
        return stats

    async def create_season_award(self, career_season_id: int, award_id: int, detail: str | None) -> SeasonAward:
        award = SeasonAward(career_season_id=career_season_id, award_id=award_id, detail=detail)
        self.db.add(award)
        await self.db.flush()
        return award
