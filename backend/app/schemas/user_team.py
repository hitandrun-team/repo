from typing import Any

from pydantic import BaseModel


class UserTeamResponse(BaseModel):
    name: str
    color: str
    slots: dict[str, Any]

    model_config = {"from_attributes": True}


class UserTeamUpdateRequest(BaseModel):
    name: str
    color: str
    slots: dict[str, Any]
