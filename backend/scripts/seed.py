"""
팀과 수상 시드 데이터 삽입 스크립트.
사용법: backend/ 디렉토리에서 python scripts/seed.py
"""
import asyncio
import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker

load_dotenv(Path(__file__).parent.parent / ".env")

TEAMS = [
    # KBO
    {"code": "seoul_twins",      "name": "서울 트윈스",      "league": "KBO"},
    {"code": "incheon_landers",  "name": "인천 랜더스",      "league": "KBO"},
    {"code": "suwon_wiz",        "name": "수원 위즈",        "league": "KBO"},
    {"code": "daejeon_eagles",   "name": "대전 이글스",      "league": "KBO"},
    {"code": "gwangju_tigers",   "name": "광주 타이거즈",    "league": "KBO"},
    {"code": "daegu_lions",      "name": "대구 라이온즈",    "league": "KBO"},
    {"code": "busan_giants",     "name": "부산 자이언츠",    "league": "KBO"},
    {"code": "changwon_dinos",   "name": "창원 다이노스",    "league": "KBO"},
    {"code": "gocheok_heroes",   "name": "고척 히어로즈",    "league": "KBO"},
    {"code": "jamsil_bears",     "name": "잠실 베어스",      "league": "KBO"},
    # KBO 퓨처스 전용
    {"code": "sangmu_phoenix",   "name": "상무 피닉스 야구단","league": "KBO"},
    {"code": "ulsan_whales",     "name": "울산 웨일즈",      "league": "KBO"},
    # NPB
    {"code": "tokyo_giants",     "name": "도쿄 자이언츠",    "league": "NPB"},
    {"code": "osaka_tigers",     "name": "오사카 타이거스",  "league": "NPB"},
    {"code": "nagoya_dragons",   "name": "나고야 드래곤즈",  "league": "NPB"},
    {"code": "yokohama_baystars","name": "요코하마 베이스타즈","league": "NPB"},
    {"code": "fukuoka_hawks",    "name": "후쿠오카 호크스",  "league": "NPB"},
    {"code": "sapporo_fighters", "name": "삿포로 파이터즈",  "league": "NPB"},
    {"code": "sendai_eagles",    "name": "센다이 이글스",    "league": "NPB"},
    {"code": "hiroshima_carp",   "name": "히로시마 카프",    "league": "NPB"},
    {"code": "kobe_buffaloes",   "name": "고베 버팔로스",    "league": "NPB"},
    {"code": "jingu_swallows",   "name": "진구 스왈로즈",    "league": "NPB"},
    {"code": "chiba_marines",    "name": "지바 마린스",      "league": "NPB"},
    {"code": "saitama_lions",    "name": "사이타마 라이온즈","league": "NPB"},
    # NPB 팜 전용
    {"code": "niigata_albirex",  "name": "니가타 알비렉스",  "league": "NPB"},
    {"code": "shizuoka_hayate",  "name": "시즈오카 하야테",  "league": "NPB"},
    # MLB
    {"code": "bronx_yankees",    "name": "브롱크스 양키스",  "league": "MLB"},
    {"code": "fenway_redsox",    "name": "펜웨이 레드삭스",  "league": "MLB"},
    {"code": "texas_astros",     "name": "텍사스 애스트로스","league": "MLB"},
    {"code": "puget_mariners",   "name": "퓨젯 매리너스",   "league": "MLB"},
    {"code": "ontario_bluejays", "name": "온타리오 블루제이스","league": "MLB"},
    {"code": "hollywood_dodgers","name": "할리우드 다저스",  "league": "MLB"},
    {"code": "wrigley_cubs",     "name": "리글리 컵스",      "league": "MLB"},
    {"code": "queens_mets",      "name": "퀸즈 메츠",        "league": "MLB"},
    {"code": "bay_giants",       "name": "베이 자이언츠",    "league": "MLB"},
    {"code": "missouri_cardinals","name": "미주리 카디널스", "league": "MLB"},
    {"code": "chesapeake_orioles","name": "체서피크 오리올스","league": "MLB"},
    {"code": "gulf_rays",        "name": "걸프 레이스",      "league": "MLB"},
    {"code": "liberty_phillies", "name": "리버티 필리스",    "league": "MLB"},
    {"code": "allegheny_pirates","name": "앨러게니 파이리츠","league": "MLB"},
    # CPBL
    {"code": "taichung_brothers","name": "타이중 브라더스",  "league": "CPBL"},
    {"code": "tainan_lions",     "name": "타이난 라이온즈",  "league": "CPBL"},
    {"code": "taoyuan_monkeys",  "name": "타오위안 몽키스",  "league": "CPBL"},
    {"code": "newtaipei_guardians","name": "신베이 가디언스","league": "CPBL"},
    {"code": "taipei_dragons",   "name": "타이베이 드래곤스","league": "CPBL"},
    {"code": "kaohsiung_hawks",  "name": "가오슝 호크스",    "league": "CPBL"},
]

AWARDS = [
    {"code": "mvp_batter",             "name": "리그 MVP",          "scope": "regular"},
    {"code": "mvp_pitcher",            "name": "리그 MVP",          "scope": "regular"},
    {"code": "cy_young",               "name": "사이영상",          "scope": "regular"},
    {"code": "sawamura",               "name": "사와무라상",         "scope": "regular"},
    {"code": "hank_aaron",             "name": "행크 애런상",        "scope": "regular"},
    {"code": "reliever_of_year",       "name": "올해의 구원투수상",  "scope": "regular"},
    {"code": "rookie_batter",          "name": "신인왕",            "scope": "regular"},
    {"code": "rookie_pitcher",         "name": "신인왕",            "scope": "regular"},
    {"code": "batting_title",          "name": "타격왕",            "scope": "regular"},
    {"code": "most_hits",              "name": "최다안타상",        "scope": "regular"},
    {"code": "home_run_king",          "name": "홈런왕",            "scope": "regular"},
    {"code": "rbi_king",               "name": "타점왕",            "scope": "regular"},
    {"code": "stolen_base_king",       "name": "도루왕",            "scope": "regular"},
    {"code": "era_title",              "name": "평균자책점상",      "scope": "regular"},
    {"code": "most_wins",              "name": "다승왕",            "scope": "regular"},
    {"code": "strikeout_king",         "name": "탈삼진왕",          "scope": "regular"},
    {"code": "save_king",              "name": "세이브왕",          "scope": "regular"},
    {"code": "hold_king",              "name": "홀드왕",            "scope": "regular"},
    {"code": "best_nine_batter",       "name": "베스트 나인",       "scope": "regular"},
    {"code": "best_nine_pitcher",      "name": "베스트 나인",       "scope": "regular"},
    {"code": "postseason_mvp_batter",  "name": "포스트시즌 MVP",   "scope": "postseason"},
    {"code": "postseason_mvp_pitcher", "name": "포스트시즌 MVP",   "scope": "postseason"},
    {"code": "futures_batting_title",  "name": "퓨처스 타격상",    "scope": "futures"},
    {"code": "futures_era_title",      "name": "퓨처스 투수상",    "scope": "futures"},
]


async def seed():
    engine = create_async_engine(os.environ["DATABASE_URL"])
    async_session = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async with async_session() as session:
        for team in TEAMS:
            await session.execute(
                text("""
                    INSERT INTO teams (code, name, league)
                    VALUES (:code, :name, :league)
                    ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, league = EXCLUDED.league
                """),
                team,
            )

        for award in AWARDS:
            await session.execute(
                text("""
                    INSERT INTO awards (code, name, scope)
                    VALUES (:code, :name, :scope)
                    ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, scope = EXCLUDED.scope
                """),
                award,
            )

        await session.commit()
        print(f"팀 {len(TEAMS)}개, 수상 {len(AWARDS)}개 삽입 완료.")

    await engine.dispose()


if __name__ == "__main__":
    asyncio.run(seed())
