from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.ranking import RankingSnapshot

router = APIRouter(prefix="/rankings", tags=["rankings"])


@router.get("")
async def get_rankings(
    category: str = Query(...),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(RankingSnapshot)
        .order_by(RankingSnapshot.snapshot_at.desc())
        .limit(1)
    )
    row = result.scalar_one_or_none()
    if row is None or category not in row.data:
        raise HTTPException(status_code=404, detail="ranking not ready")

    board = row.data[category]
    return {
        "category": board["category"],
        "updated_at": board["updated_at"],
        "entries": board["entries"][:limit],
    }
