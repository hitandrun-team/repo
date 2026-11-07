from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.core.security import create_access_token, create_refresh_token, decode_token
from app.external.google_oauth import fetch_google_user_info
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginResponse, ReissueRequest, ReissueResponse


class AuthService:
    def __init__(self, db: AsyncSession):
        self.repo = UserRepository(db)

    async def google_login(self, code: str) -> LoginResponse:
        google_user = await fetch_google_user_info(code)

        user = await self.repo.find_by_provider_and_subject("google", google_user.sub)
        if user is None:
            # sub 뒤 6자리를 suffix로 붙여 nickname 중복 방지 (최대 50자 제한)
            base = (google_user.name or "user")[:42]
            nickname = f"{base}_{google_user.sub[-6:]}"
            user = User(
                nickname=nickname,
                auth_provider="google",
                auth_subject=google_user.sub,
            )
            await self.repo.save(user)

        access_token = create_access_token(str(user.id))
        refresh_token = create_refresh_token(str(user.id))
        user.refresh_token = refresh_token

        return LoginResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            user_id=user.id,
            nickname=user.nickname,
        )

    async def reissue(self, req: ReissueRequest) -> ReissueResponse:
        try:
            user_id_str = decode_token(req.refresh_token)
        except Exception:
            raise AppException(401, "INVALID_REFRESH_TOKEN", "유효하지 않거나 만료된 리프레시 토큰입니다.")

        user = await self.repo.find_by_id(int(user_id_str))
        if user is None or user.refresh_token != req.refresh_token:
            raise AppException(401, "INVALID_REFRESH_TOKEN", "유효하지 않거나 만료된 리프레시 토큰입니다.")

        new_access = create_access_token(user_id_str)
        new_refresh = create_refresh_token(user_id_str)
        user.refresh_token = new_refresh

        return ReissueResponse(access_token=new_access, refresh_token=new_refresh)

    async def logout(self, user_id: int) -> None:
        user = await self.repo.find_by_id(user_id)
        if user:
            user.refresh_token = None
