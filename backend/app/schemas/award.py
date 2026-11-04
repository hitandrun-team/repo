from typing import Optional

from pydantic import BaseModel


class AwardResponse(BaseModel):
    id: int
    name: str
    scope: str

    model_config = {"from_attributes": True}


class SeasonAwardResponse(BaseModel):
    award_id: int
    detail: Optional[str]
    award: AwardResponse

    model_config = {"from_attributes": True}
