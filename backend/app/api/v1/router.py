from fastapi import APIRouter

from app.api.v1 import auth, careers, rankings, seasons, teams, users

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(careers.router)
api_router.include_router(rankings.router)
api_router.include_router(seasons.router)
api_router.include_router(teams.router)
api_router.include_router(users.router)
