from datetime import datetime
from typing import Optional

from pydantic import BaseModel

from app.schemas.season import CareerBattingTotals, CareerPitchingTotals


class CareerCreateRequest(BaseModel):
    name: str
    position: str
    role: str
    archetype: str
    bats: str
    throws: str
    potential: str
    seed: str
    engine_version: str
    rules_version: str


class CareerResponse(BaseModel):
    id: int
    user_id: Optional[int]
    name: str
    position: str
    role: str
    archetype: str
    bats: str
    throws: str
    potential: str
    status: str
    retire_reason: Optional[str]
    post_career: Optional[str] = None
    seed: str
    engine_version: str
    rules_version: str
    created_at: datetime
    retired_at: Optional[datetime]

    model_config = {"from_attributes": True}


class PostCareerRequest(BaseModel):
    post_career: str


class PostCareerResponse(BaseModel):
    career_id: int
    post_career: str
    post_career_chosen_at: datetime


class RetireRequest(BaseModel):
    retire_reason: str


class CareerSaveUpdateRequest(BaseModel):
    save_version: int
    actions: list
    snapshot: dict


class CareerSaveResponse(BaseModel):
    save_version: int
    actions: list
    snapshot: dict


class AwardHistoryItem(BaseModel):
    award_code: str
    award_name: str
    count: int
    years: list[int]


class TeamHistoryItem(BaseModel):
    team_code: str
    team_name: str
    league: str
    seasons: int
    from_year: int
    to_year: int


class RetirementSummaryResponse(BaseModel):
    career: CareerResponse
    first_year: int
    last_year: int
    total_seasons: int
    first_team_seasons: int
    postseason_count: int
    champion_count: int
    best_ovr: int
    best_ovr_year: int
    total_awards: int
    total_salary: int
    total_injuries: int
    total_games_missed: int
    batting: Optional[CareerBattingTotals] = None
    pitching: Optional[CareerPitchingTotals] = None
    postseason_batting: Optional[CareerBattingTotals] = None
    postseason_pitching: Optional[CareerPitchingTotals] = None
    awards: list[AwardHistoryItem]
    team_history: list[TeamHistoryItem]
