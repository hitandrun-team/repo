from __future__ import annotations

from datetime import datetime, timezone
from itertools import groupby

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.models.career import Career, CareerSave
from app.repositories.career_repository import CareerRepository
from app.repositories.team_repository import TeamRepository
from app.schemas.career import (
    AwardHistoryItem,
    CareerCreateRequest,
    CareerResponse,
    CareerSaveUpdateRequest,
    PostCareerResponse,
    RetirementSummaryResponse,
    TeamHistoryItem,
)
from app.schemas.season import CareerBattingTotals, CareerPitchingTotals


class CareerService:
    def __init__(self, db: AsyncSession):
        self.career_repo = CareerRepository(db)
        self.team_repo = TeamRepository(db)

    async def create_career(self, user_id: int | None, req: CareerCreateRequest) -> Career:
        if user_id is not None:
            existing = await self.career_repo.get_by_user_id(user_id)
            if existing:
                raise AppException(409, "CAREER_ALREADY_EXISTS", "An active career already exists.")

        career = await self.career_repo.create({
            "user_id": user_id,
            "name": req.name,
            "position": req.position,
            "role": req.role,
            "archetype": req.archetype,
            "bats": req.bats,
            "throws": req.throws,
            "potential": req.potential,
            "status": "active",
            "seed": req.seed,
            "engine_version": req.engine_version,
            "rules_version": req.rules_version,
        })
        return career
        
    async def get_my_career(self, user_id: int) -> Career:
        career = await self.career_repo.get_by_user_id(user_id)
        if not career:
            raise AppException(404, "CAREER_NOT_FOUND", "No active career found.")
        return career

    async def retire(self, user_id: int, retire_reason: str) -> Career:
        # 은퇴 자격(프로 5시즌 이상)은 결정론적 엔진의 canRetire가 이미 판정한다. 서버는 careerStatus를
        # 스스로 만들 수 없고, 은퇴 요청이 오는 시점엔 프론트에서 자격 검증이 끝나 있다.
        # 게다가 서버는 군복무 시즌을 올려받지 않아(pushSeasonRecords가 service 시즌 스킵) 시즌 수를
        # 적게 세므로, 여기서 count_seasons로 다시 검증하면 군복무를 낀 커리어의 정당한 은퇴를
        # 잘못 거부한다(RETIRE_TOO_EARLY). 스탯·수상 등 나머지를 모두 클라이언트 값으로 신뢰하는
        # 설계와도 어긋나므로 서버 재검증은 하지 않는다.
        career = await self.get_my_career(user_id)
        career.status = "retired"
        career.retire_reason = retire_reason
        # careers.retired_at은 시간대 없는 timestamp 칸이라, UTC 시각에서 시간대 표시를 떼고 넣는다 (FE.md 💬E25).
        # 시간대가 붙은 값을 넣으면 asyncpg가 거절해서 은퇴 처리가 500으로 실패했다
        career.retired_at = datetime.now(timezone.utc).replace(tzinfo=None)
        return await self.career_repo.save(career)

    async def get_retired_careers(self, user_id: int) -> list[Career]:
        return await self.career_repo.get_retired_by_user_id(user_id)

    async def delete_my_career(self, user_id: int) -> None:
        career = await self.career_repo.get_by_user_id(user_id)
        if not career:
            raise AppException(404, "CAREER_NOT_FOUND", "No active career found.")
        await self.career_repo.delete_career(career.id)

    async def update_save(self, user_id: int, req: CareerSaveUpdateRequest) -> CareerSave:
        career = await self.get_my_career(user_id)
        return await self.career_repo.upsert_save(
            career_id=career.id,
            save_version=req.save_version,
            actions=req.actions,
            snapshot=req.snapshot,
        )

    async def get_my_career_save(self, user_id: int) -> CareerSave:
        career = await self.get_my_career(user_id)
        save = await self.career_repo.get_save(career.id)
        if not save:
            raise AppException(404, "SAVE_NOT_FOUND", "Save not found.")
        return save

    async def get_retired_career_save(self, user_id: int, career_id: int) -> CareerSave:
        save = await self.career_repo.get_retired_save(user_id, career_id)
        if not save:
            raise AppException(404, "SAVE_NOT_FOUND", "Save not found.")
        return save

    async def get_public_career_save(self, career_id: int) -> CareerSave:
        save = await self.career_repo.get_public_retired_save(career_id)
        if not save:
            raise AppException(404, "SAVE_NOT_FOUND", "Save not found.")
        return save

    _VALID_POST_CAREERS = {
        "youtuber", "entertainer", "manager", "coach",
        "youth_coach", "commentator", "academy", "front_office", "farmer",
    }

    async def set_post_career(self, user_id: int, career_id: int, post_career: str) -> PostCareerResponse:
        if post_career not in self._VALID_POST_CAREERS:
            raise AppException(422, "INVALID_POST_CAREER", f"'{post_career}' is not a valid post-career code.")

        career = await self.career_repo.get_by_id(career_id)
        if not career or career.user_id != user_id:
            raise AppException(404, "CAREER_NOT_FOUND", "Career not found.")

        if career.status != "retired":
            raise AppException(409, "CAREER_NOT_RETIRED", "Career has not retired yet.")

        if career.post_career is not None:
            if career.post_career == post_career:
                return PostCareerResponse(
                    career_id=career.id,
                    post_career=career.post_career,
                    post_career_chosen_at=career.post_career_chosen_at,
                )
            raise AppException(409, "POST_CAREER_ALREADY_CHOSEN", "Post-career has already been chosen.")

        career.post_career = post_career
        career.post_career_chosen_at = datetime.now(timezone.utc).replace(tzinfo=None)
        await self.career_repo.save(career)
        return PostCareerResponse(
            career_id=career.id,
            post_career=career.post_career,
            post_career_chosen_at=career.post_career_chosen_at,
        )

    async def get_retirement_summary(self, career_id: int) -> RetirementSummaryResponse:
        career = await self.career_repo.get_career_with_seasons(career_id)
        if not career:
            raise AppException(404, "CAREER_NOT_FOUND", f"Career {career_id} not found.")

        seasons = sorted(career.seasons, key=lambda s: s.season_no)
        if not seasons:
            raise AppException(404, "NO_SEASONS", "No season records found for this career.")

        # 요약 카드 집계
        first_year = seasons[0].year
        last_year = seasons[-1].year
        total_seasons = len(seasons)
        first_team_seasons = sum(1 for s in seasons if s.level == "first_team")
        postseason_count = sum(1 for s in seasons if s.postseason)
        champion_count = sum(1 for s in seasons if s.is_champion)
        best_season = max(seasons, key=lambda s: s.ovr_end)
        best_ovr = best_season.ovr_end
        best_ovr_year = best_season.year
        total_awards = sum(len(s.awards) for s in seasons)
        total_salary = sum(s.salary for s in seasons)
        total_injuries = sum(s.injury_count for s in seasons)
        total_games_missed = sum(s.games_missed for s in seasons)

        # 타격/투구 통산 성적 집계
        reg_bat: dict = {k: 0 for k in ("games", "pa", "ab", "hits", "doubles", "triples", "hr", "rbi", "runs", "sb", "bb", "so")}
        ps_bat: dict = {k: 0 for k in reg_bat}
        reg_pit: dict = {k: 0 for k in ("games", "gs", "wins", "losses", "saves", "holds", "outs", "hits_allowed", "hr_allowed", "bb_allowed", "so", "runs_allowed", "er")}
        ps_pit: dict = {k: 0 for k in reg_pit}
        has_reg_bat = has_ps_bat = has_reg_pit = has_ps_pit = False

        for season in seasons:
            for stats in season.batting_stats:
                if stats.split in ("first_half", "second_half"):
                    has_reg_bat = True
                    for k in reg_bat:
                        reg_bat[k] += getattr(stats, k)
                elif stats.split == "postseason":
                    has_ps_bat = True
                    for k in ps_bat:
                        ps_bat[k] += getattr(stats, k)
            for stats in season.pitching_stats:
                if stats.split in ("first_half", "second_half"):
                    has_reg_pit = True
                    for k in reg_pit:
                        reg_pit[k] += getattr(stats, k)
                elif stats.split == "postseason":
                    has_ps_pit = True
                    for k in ps_pit:
                        ps_pit[k] += getattr(stats, k)

        # 수상 이력 — award_code별 그룹화
        award_map: dict[str, dict] = {}
        for season in seasons:
            for sa in season.awards:
                code = sa.award.code
                if code not in award_map:
                    award_map[code] = {"award_code": code, "award_name": sa.award.name, "count": 0, "years": []}
                award_map[code]["count"] += 1
                award_map[code]["years"].append(season.year)
        award_history = [AwardHistoryItem(**v) for v in sorted(award_map.values(), key=lambda x: -x["count"])]

        # 팀 이력 — 연속된 같은 팀 그룹화
        team_history: list[TeamHistoryItem] = []
        for _, group in groupby(seasons, key=lambda s: s.team_id):
            group_list = list(group)
            t = group_list[0].team
            team_history.append(TeamHistoryItem(
                team_code=t.code,
                team_name=t.name,
                league=t.league,
                seasons=len(group_list),
                from_year=group_list[0].year,
                to_year=group_list[-1].year,
            ))

        return RetirementSummaryResponse(
            career=CareerResponse.model_validate(career),
            first_year=first_year,
            last_year=last_year,
            total_seasons=total_seasons,
            first_team_seasons=first_team_seasons,
            postseason_count=postseason_count,
            champion_count=champion_count,
            best_ovr=best_ovr,
            best_ovr_year=best_ovr_year,
            total_awards=total_awards,
            total_salary=total_salary,
            total_injuries=total_injuries,
            total_games_missed=total_games_missed,
            batting=CareerBattingTotals(**reg_bat) if has_reg_bat else None,
            pitching=CareerPitchingTotals(**reg_pit) if has_reg_pit else None,
            postseason_batting=CareerBattingTotals(**ps_bat) if has_ps_bat else None,
            postseason_pitching=CareerPitchingTotals(**ps_pit) if has_ps_pit else None,
            awards=award_history,
            team_history=team_history,
        )
