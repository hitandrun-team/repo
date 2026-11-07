from pydantic import BaseModel


class GoogleOAuthLoginRequest(BaseModel):
    code: str


class LoginResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user_id: int
    nickname: str


class ReissueRequest(BaseModel):
    refresh_token: str


class ReissueResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    id: int
    nickname: str
    auth_provider: str

    model_config = {"from_attributes": True}
