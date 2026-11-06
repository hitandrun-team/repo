from __future__ import annotations

from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.career import Career, CareerSave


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
