from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user_team import UserTeam


class UserTeamRepository:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_user_id(self, user_id: int) -> UserTeam | None:
        result = await self.db.execute(select(UserTeam).where(UserTeam.user_id == user_id))
        return result.scalar_one_or_none()

    async def upsert(self, user_id: int, name: str, color: str, slots: dict[str, Any]) -> UserTeam:
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        team = await self.get_by_user_id(user_id)
        if team is None:
            team = UserTeam(user_id=user_id, name=name, color=color, slots=slots, updated_at=now)
            self.db.add(team)
        else:
            team.name = name
            team.color = color
            team.slots = slots
            team.updated_at = now
        await self.db.flush()
        await self.db.refresh(team)
        return team
