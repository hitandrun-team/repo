import logging

from fastapi.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

logger = logging.getLogger(__name__)


class AppException(Exception):
    def __init__(self, status_code: int, code: str, message: str):
        self.status_code = status_code
        self.code = code
        self.message = message


class AppExceptionMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        try:
            await self.app(scope, receive, send)
        except AppException as exc:
            response = JSONResponse(
                status_code=exc.status_code,
                content={"success": False, "error": {"code": exc.code, "message": exc.message}},
            )
            await response(scope, receive, send)
        except Exception:
            logger.exception("unhandled error")
            response = JSONResponse(
                status_code=500,
                content={"success": False, "error": {"code": "INTERNAL_ERROR", "message": "서버 오류"}},
            )
            await response(scope, receive, send)
