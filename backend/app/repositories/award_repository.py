from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.award import Award


class AwardRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_code(self, code: str) -> Award | None:
        result = await self.db.execute(select(Award).where(Award.code == code))
        return result.scalar_one_or_none()
