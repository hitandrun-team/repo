from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user_id
from app.db.session import get_db
from app.schemas.auth import GoogleOAuthLoginRequest, LoginResponse, ReissueRequest, ReissueResponse
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/oauth/google", response_model=LoginResponse)
async def google_login(
    req: GoogleOAuthLoginRequest,
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    result = await service.google_login(req.code)
    await db.commit()
    return result


@router.post("/reissue", response_model=ReissueResponse)
async def reissue(
    req: ReissueRequest,
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    result = await service.reissue(req)
    await db.commit()
    return result


@router.post("/logout", status_code=204)
async def logout(
    user_id: int = Depends(get_current_user_id),
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    await service.logout(user_id)
    await db.commit()
