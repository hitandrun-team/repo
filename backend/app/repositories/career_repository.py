from __future__ import annotations

from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.award import SeasonAward
from app.models.career import Career, CareerSave
from app.models.season import CareerSeason, SeasonBattingStats, SeasonPitchingStats
from app.models.item import CareerPurchase
from app.models.team import Contract


class CareerRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_user_id(self, user_id: int) -> Career | None:
        result = await self.db.execute(
            select(Career).where(Career.user_id == user_id, Career.status == "active")
        )
        return result.scalar_one_or_none()

    async def get_retired_by_user_id(self, user_id: int) -> list[Career]:
        result = await self.db.execute(
            select(Career)
            .where(Career.user_id == user_id, Career.status == "retired")
            .order_by(Career.retired_at.desc())
        )
        return list(result.scalars().all())

    async def get_by_id(self, career_id: int) -> Career | None:
        result = await self.db.execute(select(Career).where(Career.id == career_id))
        return result.scalar_one_or_none()

    async def get_career_with_seasons(self, career_id: int) -> Career | None:
        result = await self.db.execute(
            select(Career)
            .where(Career.id == career_id)
            .options(
                selectinload(Career.seasons).options(
                    selectinload(CareerSeason.team),
                    selectinload(CareerSeason.batting_stats),
                    selectinload(CareerSeason.pitching_stats),
                    selectinload(CareerSeason.awards).selectinload(SeasonAward.award),
                )
            )
        )
        return result.scalar_one_or_none()

    async def create(self, data: dict[str, Any]) -> Career:
        career = Career(**data)
        self.db.add(career)
        await self.db.flush()
        await self.db.refresh(career)
        return career

    async def save(self, career: Career) -> Career:
        await self.db.flush()
        await self.db.refresh(career)
        return career

    async def get_save(self, career_id: int) -> CareerSave | None:
        result = await self.db.execute(
            select(CareerSave).where(CareerSave.career_id == career_id)
        )
        return result.scalar_one_or_none()

    async def get_retired_save(self, user_id: int, career_id: int) -> CareerSave | None:
        result = await self.db.execute(
            select(CareerSave)
            .join(Career, CareerSave.career_id == Career.id)
            .where(
                CareerSave.career_id == career_id,
                Career.user_id == user_id,
                Career.status == "retired",
            )
        )
        return result.scalar_one_or_none()

    async def delete_career(self, career_id: int) -> None:
        # FK에 CASCADE가 없으므로 의존 테이블부터 순서대로 삭제한다
        season_ids = (
            select(CareerSeason.id).where(CareerSeason.career_id == career_id)
        ).scalar_subquery()
        await self.db.execute(delete(SeasonBattingStats).where(SeasonBattingStats.career_season_id.in_(season_ids)))
        await self.db.execute(delete(SeasonPitchingStats).where(SeasonPitchingStats.career_season_id.in_(season_ids)))
        await self.db.execute(delete(SeasonAward).where(SeasonAward.career_season_id.in_(season_ids)))
        await self.db.execute(delete(CareerSeason).where(CareerSeason.career_id == career_id))
        await self.db.execute(delete(CareerSave).where(CareerSave.career_id == career_id))
        await self.db.execute(delete(CareerPurchase).where(CareerPurchase.career_id == career_id))
        await self.db.execute(delete(Contract).where(Contract.career_id == career_id))
        await self.db.execute(delete(Career).where(Career.id == career_id))
        await self.db.flush()

    async def count_seasons(self, career_id: int) -> int:
        from sqlalchemy import func
        result = await self.db.execute(
            select(func.count()).select_from(CareerSeason).where(CareerSeason.career_id == career_id)
        )
        return result.scalar_one()

    async def upsert_save(self, career_id: int, save_version: int, actions: list, snapshot: dict) -> CareerSave:
        career_save = await self.get_save(career_id)
        if career_save is None:
            career_save = CareerSave(
                career_id=career_id,
                save_version=save_version,
                actions=actions,
                snapshot=snapshot,
            )
            self.db.add(career_save)
        else:
            career_save.save_version = save_version
            career_save.actions = actions
            career_save.snapshot = snapshot
        await self.db.flush()
        await self.db.refresh(career_save)
        return career_save
