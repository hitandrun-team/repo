from typing import Optional

from fastapi import APIRouter, Depends, Header, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.schemas.career import CareerCreateRequest, CareerResponse, CareerSaveUpdateRequest, RetireRequest
from app.schemas.season import CareerStatisticsResponse
from app.services.career_service import CareerService
from app.services.season_service import SeasonService

router = APIRouter(prefix="/careers", tags=["careers"])


async def get_dev_user_id(x_user_id: int = Header(..., description="개발용 임시 user_id")) -> int:
    return x_user_id


@router.post("", response_model=CareerResponse, status_code=201)
async def create_career(
    req: CareerCreateRequest,
    user_id: int = Depends(get_dev_user_id),
    db: AsyncSession = Depends(get_db),
):
    service = CareerService(db)
    career = await service.create_career(user_id, req)
    await db.commit()
    return career


@router.get("/me", response_model=CareerResponse)
async def get_my_career(
    user_id: int = Depends(get_dev_user_id),
    db: AsyncSession = Depends(get_db),
):
    service = CareerService(db)
    return await service.get_my_career(user_id)


@router.post("/me/retirement", response_model=CareerResponse)
async def retire_career(
    req: RetireRequest,
    user_id: int = Depends(get_dev_user_id),
    db: AsyncSession = Depends(get_db),
):
    service = CareerService(db)
    career = await service.retire(user_id, req.retire_reason)
    await db.commit()
    return career


@router.put("/me/save", status_code=204)
async def update_save(
    req: CareerSaveUpdateRequest,
    user_id: int = Depends(get_dev_user_id),
    db: AsyncSession = Depends(get_db),
):
    service = CareerService(db)
    await service.update_save(user_id, req)
    await db.commit()


@router.get("/me/retired", response_model=list[CareerResponse])
async def get_retired_careers(
    user_id: int = Depends(get_dev_user_id),
    db: AsyncSession = Depends(get_db),
):
    service = CareerService(db)
    return await service.get_retired_careers(user_id)


@router.get("/me/statistics", response_model=CareerStatisticsResponse)
async def get_career_statistics(
    split: Optional[str] = Query(None, description="특정 split만 집계 (예: regular, postseason)"),
    user_id: int = Depends(get_dev_user_id),
    db: AsyncSession = Depends(get_db),
):
    service = SeasonService(db)
    return await service.get_career_statistics(user_id, split=split)
