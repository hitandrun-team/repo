from typing import Any

from pydantic import BaseModel


class ItemResponse(BaseModel):
    id: int
    name: str
    category: str
    price: int
    effect: dict[str, Any]
    available_phase: str

    model_config = {"from_attributes": True}


class PurchaseRequest(BaseModel):
    item_id: int
    season_no: int
    phase: str


class PurchaseResponse(BaseModel):
    id: int
    item_id: int
    season_no: int
    phase: str
    price_paid: int

    model_config = {"from_attributes": True}
