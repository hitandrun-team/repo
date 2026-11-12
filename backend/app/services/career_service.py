from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.models.career import Career, CareerSave
from app.repositories.career_repository import CareerRepository
from app.repositories.team_repository import TeamRepository
from app.schemas.career import CareerCreateRequest, CareerSaveUpdateRequest


class CareerService:
    def __init__(self, db: AsyncSession):
        self.career_repo = CareerRepository(db)
        self.team_repo = TeamRepository(db)

    async def create_career(self, user_id: int | None, req: CareerCreateRequest) -> Career:
        if user_id is not None:
            existing = await self.career_repo.get_by_user_id(user_id)
            if existing:
                raise AppException(409, "CAREER_ALREADY_EXISTS", "An active career already exists.")

        career = await self.career_repo.create({
            "user_id": user_id,
            "name": req.name,
            "position": req.position,
            "role": req.role,
            "archetype": req.archetype,
            "bats": req.bats,
            "throws": req.throws,
            "potential": req.potential,
            "status": "active",
            "seed": req.seed,
            "engine_version": req.engine_version,
            "rules_version": req.rules_version,
        })
        return career

    async def get_my_career(self, user_id: int) -> Career:
        career = await self.career_repo.get_by_user_id(user_id)
        if not career:
            raise AppException(404, "CAREER_NOT_FOUND", "No active career found.")
        return career

    async def retire(self, user_id: int, retire_reason: str) -> Career:
        career = await self.get_my_career(user_id)
        career.status = "retired"
        career.retire_reason = retire_reason
        # careers.retired_at은 시간대 없는 timestamp 칸이라, UTC 시각에서 시간대 표시를 떼고 넣는다 (FE.md 💬E25).
        # 시간대가 붙은 값을 넣으면 asyncpg가 거절해서 은퇴 처리가 500으로 실패했다
        career.retired_at = datetime.now(timezone.utc).replace(tzinfo=None)
        return await self.career_repo.save(career)

    async def get_retired_careers(self, user_id: int) -> list[Career]:
        return await self.career_repo.get_retired_by_user_id(user_id)

    async def update_save(self, user_id: int, req: CareerSaveUpdateRequest) -> CareerSave:
        career = await self.get_my_career(user_id)
        return await self.career_repo.upsert_save(
            career_id=career.id,
            save_version=req.save_version,
            actions=req.actions,
            snapshot=req.snapshot,
        )
