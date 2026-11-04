from pydantic import BaseModel


class OAuthCallbackRequest(BaseModel):
    provider: str
    code: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: int
    nickname: str
    auth_provider: str

    model_config = {"from_attributes": True}
