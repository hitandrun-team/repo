# 히트앤런 프로젝트 메모

## 실 배포 전 제거 항목

### 설정 화면 (`frontend/src/features/settings/SettingsScreen.tsx`)

배포 전에 아래 두 섹션을 제거해야 한다.

- **세이브** 섹션 (`<section>` — h1 "세이브", 세이브 내보내기/가져오기 버튼)
- **커리어 점검** 섹션 (`<section>` — h2 "커리어 점검", 처음부터 다시 계산해 보기/커리어 지우기 버튼)

커리어 점검은 엔진 결정성 검증용 디버그 기능이므로 사용자에게 노출하지 않는다.
세이브 내보내기/가져오기는 개발·테스트 편의용으로 추가된 기능이므로 배포 버전에서는 제거한다.

## 운영 배포 시 마이그레이션 설정

`backend/app/main.py`의 `run_migrations()`는 `APP_ENV=production`이면 건너뛴다.
운영(Render)에서는 반드시 **Pre-Deploy Command**에 `alembic upgrade head`를 설정해야 한다.
Pre-Deploy 없이 `APP_ENV=production`으로 배포하면 마이그레이션이 실행되지 않아 DB 구조가 뒤처질 수 있다.
