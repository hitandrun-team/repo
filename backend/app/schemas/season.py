from typing import Optional

from pydantic import BaseModel


class BattingStatsRequest(BaseModel):
    games: int = 0
    pa: int = 0
    ab: int = 0
    hits: int = 0
    doubles: int = 0
    triples: int = 0
    hr: int = 0
    rbi: int = 0
    runs: int = 0
    sb: int = 0
    bb: int = 0
    so: int = 0


class PitchingStatsRequest(BaseModel):
    games: int = 0
    gs: int = 0
    wins: int = 0
    losses: int = 0
    saves: int = 0
    holds: int = 0
    outs: int = 0
    hits_allowed: int = 0
    hr_allowed: int = 0
    bb_allowed: int = 0
    so: int = 0
    runs_allowed: int = 0
    er: int = 0


class AwardSubmitItem(BaseModel):
    award_code: str
    detail: Optional[str] = None


class SeasonSplitStatsRequest(BaseModel):
    split: str
    batting: Optional[BattingStatsRequest] = None
    pitching: Optional[PitchingStatsRequest] = None


class GoalSubmitItem(BaseModel):
    code: str
    bonus: int
    achieved: bool


class SeasonRecordSubmitRequest(BaseModel):
    season_no: int
    year: int
    age: int
    team_code: str
    level: str
    ovr_end: int
    is_champion: bool = False
    postseason: bool = False
    salary: int = 0
    rank: Optional[int] = None
    injury_count: int = 0
    games_missed: int = 0
    splits: list[SeasonSplitStatsRequest]
    awards: list[AwardSubmitItem] = []
    goal: Optional[GoalSubmitItem] = None


class SeasonResponse(BaseModel):
    id: int
    career_id: int
    season_no: int
    year: int
    age: int
    team_id: int
    level: str
    ovr_end: int
    is_champion: bool
    postseason: bool
    salary: int
    rank: Optional[int]
    injury_count: int
    games_missed: int
    goal_code: Optional[str]
    goal_bonus: Optional[int]
    goal_status: str
    goal_paid: int

    model_config = {"from_attributes": True}


class CareerBattingTotals(BaseModel):
    games: int
    pa: int
    ab: int
    hits: int
    doubles: int
    triples: int
    hr: int
    rbi: int
    runs: int
    sb: int
    bb: int
    so: int


class CareerPitchingTotals(BaseModel):
    games: int
    gs: int
    wins: int
    losses: int
    saves: int
    holds: int
    outs: int
    hits_allowed: int
    hr_allowed: int
    bb_allowed: int
    so: int
    runs_allowed: int
    er: int


class CareerStatisticsResponse(BaseModel):
    seasons_count: int
    batting: Optional[CareerBattingTotals] = None
    pitching: Optional[CareerPitchingTotals] = None
