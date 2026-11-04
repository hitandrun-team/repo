from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.models.season import CareerSeason
from app.repositories.career_repository import CareerRepository
from app.repositories.season_repository import SeasonRepository
from app.schemas.season import (
    CareerBattingTotals,
    CareerPitchingTotals,
    CareerStatisticsResponse,
    SeasonRecordSubmitRequest,
)


class SeasonService:
    def __init__(self, db: AsyncSession):
        self.career_repo = CareerRepository(db)
        self.season_repo = SeasonRepository(db)

    async def submit_season_record(self, user_id: int, req: SeasonRecordSubmitRequest) -> CareerSeason:
        career = await self.career_repo.get_by_user_id(user_id)
        if not career:
            raise AppException(404, "CAREER_NOT_FOUND", "No active career found.")

        existing = await self.season_repo.get_by_career_and_season_no(career.id, req.season_no)
        if existing:
            raise AppException(409, "SEASON_ALREADY_EXISTS", "Season record already submitted.")

        season = await self.season_repo.create_season({
            "career_id": career.id,
            "season_no": req.season_no,
            "year": req.year,
            "age": req.age,
            "team_id": req.team_id,
            "level": req.level,
            "ovr_end": req.ovr_end,
        })

        for split_item in req.splits:
            if split_item.batting:
                await self.season_repo.create_batting_stats(
                    career_season_id=season.id,
                    split=split_item.split,
                    data=split_item.batting.model_dump(),
                )
            if split_item.pitching:
                await self.season_repo.create_pitching_stats(
                    career_season_id=season.id,
                    split=split_item.split,
                    data=split_item.pitching.model_dump(),
                )

        for award_item in req.awards:
            await self.season_repo.create_season_award(
                career_season_id=season.id,
                award_id=award_item.award_id,
                detail=award_item.detail,
            )

        return season

    async def get_career_statistics(
        self,
        user_id: int,
        split: str | None = None,
    ) -> CareerStatisticsResponse:
        career = await self.career_repo.get_by_user_id(user_id)
        if not career:
            raise AppException(404, "CAREER_NOT_FOUND", "No active career found.")

        seasons = await self.season_repo.get_all_by_career(career.id)

        batting_totals: dict = {
            "games": 0, "pa": 0, "ab": 0, "hits": 0, "doubles": 0, "triples": 0,
            "hr": 0, "rbi": 0, "runs": 0, "sb": 0, "bb": 0, "so": 0,
        }
        pitching_totals: dict = {
            "games": 0, "gs": 0, "wins": 0, "losses": 0, "saves": 0, "holds": 0,
            "outs": 0, "hits_allowed": 0, "hr_allowed": 0, "bb_allowed": 0,
            "so": 0, "runs_allowed": 0, "er": 0,
        }
        has_batting = False
        has_pitching = False

        for season in seasons:
            for stats in season.batting_stats:
                if split is not None and stats.split != split:
                    continue
                has_batting = True
                for key in batting_totals:
                    batting_totals[key] += getattr(stats, key)

            for stats in season.pitching_stats:
                if split is not None and stats.split != split:
                    continue
                has_pitching = True
                for key in pitching_totals:
                    pitching_totals[key] += getattr(stats, key)

        return CareerStatisticsResponse(
            seasons_count=len(seasons),
            batting=CareerBattingTotals(**batting_totals) if has_batting else None,
            pitching=CareerPitchingTotals(**pitching_totals) if has_pitching else None,
        )
