from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.career import Career, CareerSave
from app.models.ranking import RankingSnapshot
from app.models.user import User

logger = logging.getLogger(__name__)


def public_nickname(nickname: str | None) -> str | None:
    # 닉네임 끝의 "_숫자6자리"는 구글 계정 번호 일부라 공개 순위표에 싣지 않는다
    return re.sub(r"_\d{6}$", "", nickname) if nickname else nickname

# 프론트엔드 content/teams.ts USA_TEAMS 목록과 동일
MLB_TEAM_CODES: frozenset[str] = frozenset({
    "bronx_yankees", "fenway_redsox", "texas_astros", "puget_mariners",
    "ontario_bluejays", "hollywood_dodgers", "wrigley_cubs", "queens_mets",
    "bay_giants", "missouri_cardinals", "chesapeake_orioles", "gulf_rays",
    "liberty_phillies", "allegheny_pirates",
})

# cy_young은 MLB 투수의 MVP 역할이므로 함께 집계한다
MVP_AWARDS: frozenset[str] = frozenset({"mvp_batter", "mvp_pitcher", "cy_young"})

# 프론트엔드 content/awards.ts effect.money 값 (만원 단위)
AWARD_MONEY: dict[str, int] = {
    "mvp_batter": 5000, "mvp_pitcher": 5000,
    "cy_young": 4000, "sawamura": 4000,
    "hank_aaron": 2000, "reliever_of_year": 2000,
    "rookie_batter": 2000, "rookie_pitcher": 2000,
    "postseason_mvp_batter": 2000, "postseason_mvp_pitcher": 2000,
    "batting_title": 1500, "home_run_king": 1500, "rbi_king": 1500,
    "era_title": 1500, "most_wins": 1500, "save_king": 1500,
    "most_hits": 1000, "stolen_base_king": 1000, "strikeout_king": 1000,
    "hold_king": 1000,
    "best_nine_batter": 1000, "golden_glove_kbo_batter": 1000, "silver_slugger": 1000,
    "best_nine_pitcher": 1000, "golden_glove_kbo_pitcher": 1000,
    "defense_award_kbo": 1000, "golden_glove": 1000, "gold_glove": 1000,
    "futures_batting_title": 300, "futures_era_title": 300,
}

# 프론트엔드 lib/careerJourney.ts BATTER_MARKS / PITCHER_MARKS
BATTER_MARKS: list[tuple[str, list[int]]] = [
    ("hr",   [100, 200, 300, 400, 500, 600]),
    ("hits", [1000, 2000, 3000]),
    ("rbi",  [1000, 1500]),
]
PITCHER_MARKS: list[tuple[str, list[int]]] = [
    ("wins",  [100, 150, 200, 250, 300]),
    ("so",    [1000, 2000, 3000]),
    ("saves", [100, 200, 300, 400]),
]

CATEGORIES = ["mlb_mvp", "best_ovr", "career_value"]


def _game_state(outer: dict[str, Any]) -> dict[str, Any]:
    # career_saves.snapshot 은 { savedAt, createdWith, state: GameState } 구조
    return outer.get("state") or {}


def _mlb_mvp_count(game: dict[str, Any]) -> int:
    return sum(
        1
        for s in game.get("history", [])
        if s.get("level") == "first_team"
        and s.get("teamCode") in MLB_TEAM_CODES
        and any(a in MVP_AWARDS for a in s.get("awards", []))
    )


def _best_ovr(game: dict[str, Any]) -> int:
    return max((s.get("ovrEnd", 0) for s in game.get("history", [])), default=0)


def _merge_int_lines(lines: list[dict[str, Any] | None], key: str) -> int:
    return sum((line or {}).get(key) or 0 for line in lines)


def _count_record_marks(game: dict[str, Any]) -> int:
    history = game.get("history", [])
    is_batter = (game.get("player") or {}).get("playerType") == "batter"
    mark_defs = BATTER_MARKS if is_batter else PITCHER_MARKS
    totals: dict[str, int] = {}
    count = 0
    for season in history:
        batting = season.get("batting") or {}
        pitching = season.get("pitching") or {}
        # 정규시즌 = 전반기 + 후반기 (포스트시즌 제외)
        if is_batter:
            halves = [batting.get("first_half"), batting.get("second_half")]
        else:
            halves = [pitching.get("first_half"), pitching.get("second_half")]
        for stat_key, steps in mark_defs:
            before = totals.get(stat_key, 0)
            after = before + _merge_int_lines(halves, stat_key)
            totals[stat_key] = after
            count += sum(1 for step in steps if before < step <= after)
    return count


def _career_value(game: dict[str, Any]) -> int:
    history = game.get("history", [])
    salaries = [s.get("salary") or 0 for s in history]
    peak_salary = max(salaries, default=0)
    salary_total = sum(salaries)
    award_codes: list[str] = [a for s in history for a in s.get("awards", [])]
    prize_total = sum(AWARD_MONEY.get(code, 0) for code in award_codes)
    high_school = game.get("highSchool") or {}
    draft = high_school.get("draft") or {}
    signing_bonus = draft.get("bonus") or 0
    incentive_total = sum(s.get("goalPaid") or 0 for s in history)
    income = salary_total + prize_total + signing_bonus + incentive_total
    championships = sum(1 for s in history if s.get("champion"))
    marks = _count_record_marks(game)
    return (
        round(peak_salary * 3)
        + round(income * 0.5)
        + len(award_codes) * 20_000
        + championships * 50_000
        + marks * 30_000
    )


def _compute_scores(outer: dict[str, Any]) -> dict[str, int]:
    game = _game_state(outer)
    return {
        "mlb_mvp": _mlb_mvp_count(game),
        "best_ovr": _best_ovr(game),
        "career_value": _career_value(game),
    }


def _avatar_spec(game: dict[str, Any]) -> dict[str, Any] | None:
    player = game.get("player") or {}
    player_type = player.get("playerType")
    look = player.get("look")
    gear = player.get("gear")
    if not player_type or not look or gear is None:
        return None
    bats = player.get("bats")
    throws = player.get("throws")
    left = (bats == "left") if player_type == "batter" else (throws == "left")
    return {"playerType": player_type, "look": look, "gear": gear, "left": left}


def _rank_entries(
    entries: list[dict[str, Any]],
    category: str,
) -> list[dict[str, Any]]:
    # 타이브레이크 순서: 선택 카테고리 → 나머지 두 카테고리 고정 순서 → career_id 오름차순
    order = [category] + [c for c in CATEGORIES if c != category]

    def sort_key(e: dict[str, Any]) -> tuple:
        scores = e["_scores"]
        return tuple(-scores[c] for c in order) + (e["career_id"],)

    filtered = [e for e in entries if category != "mlb_mvp" or e["_scores"]["mlb_mvp"] > 0]
    filtered.sort(key=sort_key)
    result = []
    for rank, entry in enumerate(filtered[:50], start=1):
        result.append({
            "rank": rank,
            "career_id": entry["career_id"],
            "player_name": entry["player_name"],
            "nickname": entry["nickname"],
            "role": entry["role"],
            "position": entry["position"],
            "last_team_code": entry["last_team_code"],
            "value": entry["_scores"][category],
            "avatar_spec": entry["avatar_spec"],
        })
    return result


async def build_ranking_snapshot(db: AsyncSession) -> None:
    result = await db.execute(
        select(Career, CareerSave, User)
        .join(CareerSave, Career.id == CareerSave.career_id)
        .outerjoin(User, Career.user_id == User.id)
        .where(Career.status == "retired")
    )
    rows = result.all()

    entries: list[dict[str, Any]] = []
    for career, save, user in rows:
        try:
            snapshot = save.snapshot
            scores = _compute_scores(snapshot)
            game = _game_state(snapshot)
            history = game.get("history") or []
            last_team = history[-1].get("teamCode") if history else None
            entries.append({
                "career_id": career.id,
                "player_name": career.name,
                "nickname": public_nickname(user.nickname) if user else None,
                "role": career.role,
                "position": career.position,
                "last_team_code": last_team,
                "avatar_spec": _avatar_spec(game),
                "_scores": scores,
            })
        except Exception:
            logger.exception("ranking score failed for career_id=%d", career.id)

    now = datetime.now(timezone.utc).isoformat()
    data: dict[str, Any] = {}
    for cat in CATEGORIES:
        data[cat] = {
            "category": cat,
            "updated_at": now,
            "entries": _rank_entries(entries, cat),
        }

    snapshot_row = RankingSnapshot(data=data)
    db.add(snapshot_row)
    await db.commit()
    logger.info("ranking snapshot built: %d careers", len(entries))
