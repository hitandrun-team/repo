import asyncio
import logging
from concurrent.futures import ThreadPoolExecutor

from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.exceptions import AppExceptionMiddleware
from app.db.session import AsyncSessionLocal, get_db
from app.services.ranking_service import build_ranking_snapshot

logger = logging.getLogger(__name__)

_LEVEL_COLORS = {
    "DEBUG":    "\033[36m",   # cyan
    "INFO":     "\033[32m",   # green
    "WARNING":  "\033[33m",   # yellow
    "ERROR":    "\033[31m",   # red
    "CRITICAL": "\033[1;31m", # bold red
}
_RESET = "\033[0m"

class _ColorFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        color = _LEVEL_COLORS.get(record.levelname, "")
        record.levelname = f"{color}{record.levelname}{_RESET}"
        return super().format(record)

_fmt = _ColorFormatter("%(asctime)s %(levelname)s:     %(message)s", datefmt="%Y-%m-%d %H:%M:%S")
for _name in ("uvicorn", "uvicorn.access", "uvicorn.error"):
    _handler = logging.StreamHandler()
    _handler.setFormatter(_fmt)
    _log = logging.getLogger(_name)
    _log.handlers = [_handler]
    _log.propagate = False

app = FastAPI(
    title=settings.APP_NAME,
    version="0.1.0",
)

app.add_middleware(AppExceptionMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")


def _run_migrations_sync() -> None:
    alembic_cfg = Config("alembic.ini")
    command.upgrade(alembic_cfg, "head")


@app.on_event("startup")
async def run_migrations() -> None:
    if settings.APP_ENV == "production":
        return
    loop = asyncio.get_event_loop()
    with ThreadPoolExecutor() as pool:
        await loop.run_in_executor(pool, _run_migrations_sync)


async def _ranking_loop() -> None:
    while True:
        try:
            async with AsyncSessionLocal() as db:
                await build_ranking_snapshot(db)
        except Exception:
            logger.exception("ranking snapshot failed")
        await asyncio.sleep(30 * 60)


@app.on_event("startup")
async def start_ranking_scheduler() -> None:
    asyncio.create_task(_ranking_loop())


@app.get("/health")
async def health_check():
    return {"status": "ok"}


@app.get("/health/ready")
async def health_ready():
    try:
        async with AsyncSessionLocal() as db:
            version_result = await db.execute(text("SELECT version_num FROM alembic_version"))
            migration = version_result.scalar()
        return {"status": "ok", "db": "ok", "migration": migration}
    except Exception:
        logger.exception("health/ready db check failed")
        return JSONResponse(status_code=503, content={"status": "error", "db": "unreachable", "migration": None})
