from fastapi import APIRouter

from app.api.v1 import careers, seasons, teams

api_router = APIRouter()
api_router.include_router(careers.router)
api_router.include_router(seasons.router)
api_router.include_router(teams.router)
