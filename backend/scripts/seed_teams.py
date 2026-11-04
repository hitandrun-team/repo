"""KBO 10개 구단 초기 데이터 삽입 스크립트."""
import asyncio
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).parent.parent))

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.models.team import Team

KBO_TEAMS = [
    {"name": "두산 베어스", "league": "KBO"},
    {"name": "LG 트윈스", "league": "KBO"},
    {"name": "키움 히어로즈", "league": "KBO"},
    {"name": "SSG 랜더스", "league": "KBO"},
    {"name": "NC 다이노스", "league": "KBO"},
    {"name": "KT 위즈", "league": "KBO"},
    {"name": "롯데 자이언츠", "league": "KBO"},
    {"name": "삼성 라이온즈", "league": "KBO"},
    {"name": "한화 이글스", "league": "KBO"},
    {"name": "KIA 타이거즈", "league": "KBO"},
]


async def seed():
    engine = create_async_engine(settings.DATABASE_URL)
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as session:
        existing = await session.execute(select(Team))
        if existing.scalars().first():
            print("이미 구단 데이터가 존재합니다.")
            return

        for t in KBO_TEAMS:
            session.add(Team(name=t["name"], league=t["league"]))
        await session.commit()
        print(f"KBO 구단 {len(KBO_TEAMS)}개 삽입 완료.")

    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(seed())
