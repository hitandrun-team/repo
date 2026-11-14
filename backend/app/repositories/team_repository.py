from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.team import Team


class TeamRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_all(self) -> list[Team]:
        result = await self.db.execute(select(Team))
        return list(result.scalars().all())

    async def get_by_id(self, team_id: int) -> Team | None:
        result = await self.db.execute(select(Team).where(Team.id == team_id))
        return result.scalar_one_or_none()

    async def get_by_code(self, code: str) -> Team | None:
        result = await self.db.execute(select(Team).where(Team.code == code))
        return result.scalar_one_or_none()
