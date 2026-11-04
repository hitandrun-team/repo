from datetime import datetime
from typing import Optional

from pydantic import BaseModel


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
    seed: str
    engine_version: str
    rules_version: str
    created_at: datetime
    retired_at: Optional[datetime]

    model_config = {"from_attributes": True}


class RetireRequest(BaseModel):
    retire_reason: str


class CareerSaveUpdateRequest(BaseModel):
    save_version: int
    actions: list
    snapshot: dict
