# Google OAuth 로그인

HTTP 메서드: POST
HTTP 상태코드: 200 Ok, 400 Bad Request, 500 Server Error
URL Path: /api/v1/auth/oauth/google
버전: V1
분류: Auth
엑세스 토큰 필요: X

# Request

## Headers

- `Content-Type: application/json`
- `Accept: application/json`

## Body

```json
{
  "code": "4/0AUn6Hd..."
}
```

| 필드 | 타입   | 필수 | 설명                              |
|------|--------|------|-----------------------------------|
| code | string | O    | Google OAuth Authorization Code   |

# Response

## 200 OK

```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "user_id": 1,
  "nickname": "정수혁_862233"
}
```

| 필드          | 타입   | 설명                              |
|---------------|--------|-----------------------------------|
| access_token  | string | JWT 액세스 토큰 (유효기간 30분)   |
| refresh_token | string | JWT 리프레시 토큰 (유효기간 7일)  |
| token_type    | string | 고정값 "bearer"                   |
| user_id       | int    | DB에 저장된 유저 PK               |
| nickname      | string | Google 이름 + subject ID 뒷자리   |

## 400 Bad Request

```json
{
  "error": {
    "code": "INVALID_CODE",
    "message": "유효하지 않은 인증 코드입니다."
  }
}
```

## 500 Internal Server Error

```json
{
  "error": {
    "code": "INTERNAL_SERVER_ERROR",
    "message": "서버 내부에 오류가 발생했습니다."
  }
}
```
