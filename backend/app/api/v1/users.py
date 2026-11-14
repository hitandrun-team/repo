from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user_id
from app.db.session import get_db
from app.repositories.user_team_repository import UserTeamRepository
from app.schemas.user_team import UserTeamResponse, UserTeamUpdateRequest

router = APIRouter(prefix="/users", tags=["users"])

_DEFAULT_TEAM_NAME = "히트앤런 드림즈"
_DEFAULT_TEAM_COLOR = "teal"


@router.get("/me/team", response_model=UserTeamResponse)
async def get_my_team(
    user_id: int = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    repo = UserTeamRepository(db)
    team = await repo.get_by_user_id(user_id)
    if team is None:
        return UserTeamResponse(name=_DEFAULT_TEAM_NAME, color=_DEFAULT_TEAM_COLOR, slots={})
    return team


@router.put("/me/team", response_model=UserTeamResponse)
async def upsert_my_team(
    req: UserTeamUpdateRequest,
    user_id: int = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    repo = UserTeamRepository(db)
    team = await repo.upsert(user_id, req.name, req.color, req.slots)
    await db.commit()
    return team
