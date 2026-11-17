from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from sqlalchemy import BigInteger, Boolean, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.career import Career
    from app.models.team import Team
    from app.models.award import SeasonAward


class CareerSeason(Base):
    __tablename__ = "career_seasons"
    __table_args__ = (
        UniqueConstraint("career_id", "season_no", name="uq_career_seasons_career_season"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    career_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("careers.id", ondelete="CASCADE"), nullable=False)
    season_no: Mapped[int] = mapped_column(Integer, nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    age: Mapped[int] = mapped_column(Integer, nullable=False)
    team_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("teams.id"), nullable=False)
    level: Mapped[str] = mapped_column(String(20), nullable=False)
    ovr_end: Mapped[int] = mapped_column(Integer, nullable=False)
    is_champion: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    postseason: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    salary: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rank: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    injury_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    games_missed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    # 시즌 목표 인센티브
    goal_code: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    goal_bonus: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    goal_status: Mapped[str] = mapped_column(String(20), nullable=False, default="none")
    goal_paid: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    career: Mapped["Career"] = relationship(back_populates="seasons")
    team: Mapped["Team"] = relationship(back_populates="career_seasons")
    batting_stats: Mapped[list["SeasonBattingStats"]] = relationship(back_populates="career_season")
    pitching_stats: Mapped[list["SeasonPitchingStats"]] = relationship(back_populates="career_season")
    awards: Mapped[list["SeasonAward"]] = relationship(back_populates="career_season")


class SeasonBattingStats(Base):
    __tablename__ = "season_batting_stats"

    career_season_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("career_seasons.id", ondelete="CASCADE"), primary_key=True)
    split: Mapped[str] = mapped_column(String(20), primary_key=True)

    games: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pa: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    ab: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    hits: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    doubles: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    triples: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    hr: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    rbi: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    runs: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    sb: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    bb: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    so: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    career_season: Mapped["CareerSeason"] = relationship(back_populates="batting_stats")


class SeasonPitchingStats(Base):
    __tablename__ = "season_pitching_stats"

    career_season_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("career_seasons.id", ondelete="CASCADE"), primary_key=True)
    split: Mapped[str] = mapped_column(String(20), primary_key=True)

    games: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    gs: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    wins: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    losses: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    saves: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    holds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    outs: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    hits_allowed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    hr_allowed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    bb_allowed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    so: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    runs_allowed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    er: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    career_season: Mapped["CareerSeason"] = relationship(back_populates="pitching_stats")
