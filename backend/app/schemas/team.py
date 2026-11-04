from typing import Optional

from pydantic import BaseModel


class TeamResponse(BaseModel):
    id: int
    name: str
    league: str
    emblem: Optional[str]

    model_config = {"from_attributes": True}


class ContractResponse(BaseModel):
    id: int
    team_id: int
    start_season: int
    end_season: int
    salary: int
    type: str

    model_config = {"from_attributes": True}
