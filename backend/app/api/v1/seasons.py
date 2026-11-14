from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user_id
from app.db.session import get_db
from app.schemas.season import SeasonRecordSubmitRequest, SeasonResponse
from app.services.season_service import SeasonService

router = APIRouter(prefix="/seasons", tags=["seasons"])


@router.post("/records", response_model=SeasonResponse, status_code=201)
async def submit_season_record(
    req: SeasonRecordSubmitRequest,
    user_id: int = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    service = SeasonService(db)
    season = await service.submit_season_record(user_id, req)
    await db.commit()
    return season
