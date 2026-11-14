import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.exceptions import AppExceptionMiddleware

_fmt = logging.Formatter("%(asctime)s %(levelname)s:     %(message)s", datefmt="%Y-%m-%d %H:%M:%S")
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
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")


@app.get("/health")
async def health_check():
    return {"status": "ok"}
