from dataclasses import dataclass

import httpx

from app.core.config import settings
from app.core.exceptions import AppException

_TOKEN_URL = "https://oauth2.googleapis.com/token"
_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"


@dataclass
class GoogleUserInfo:
    sub: str
    email: str
    name: str
    picture: str | None


async def fetch_google_user_info(code: str) -> GoogleUserInfo:
    async with httpx.AsyncClient() as client:
        token_resp = await client.post(
            _TOKEN_URL,
            data={
                "grant_type": "authorization_code",
                "code": code,
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            },
        )
        if token_resp.status_code == 400:
            raise AppException(400, "INVALID_OAUTH_CODE", "유효하지 않은 OAuth 인증 코드입니다.")
        if token_resp.is_error:
            raise AppException(502, "OAUTH_SERVER_ERROR", "소셜 로그인 서버에서 오류가 발생했습니다.")

        access_token = token_resp.json()["access_token"]

        userinfo_resp = await client.get(
            _USERINFO_URL,
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if userinfo_resp.is_error:
            raise AppException(502, "OAUTH_SERVER_ERROR", "소셜 로그인 서버에서 오류가 발생했습니다.")

        data = userinfo_resp.json()
        return GoogleUserInfo(
            sub=data["sub"],
            email=data.get("email", ""),
            name=data.get("name", ""),
            picture=data.get("picture"),
        )
