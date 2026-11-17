from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from sqlalchemy import BigInteger, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.career import Career
    from app.models.season import CareerSeason


class Team(Base):
    __tablename__ = "teams"
    __table_args__ = (
        UniqueConstraint("code", name="uq_teams_code"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(50), nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    league: Mapped[str] = mapped_column(String(20), nullable=False)
    owner_user_id: Mapped[Optional[int]] = mapped_column(BigInteger, ForeignKey("users.id"), nullable=True)
    emblem: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    owner: Mapped[Optional["User"]] = relationship(back_populates="teams")
    career_seasons: Mapped[list["CareerSeason"]] = relationship(back_populates="team")
    contracts: Mapped[list["Contract"]] = relationship(back_populates="team")


class Contract(Base):
    __tablename__ = "contracts"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    career_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("careers.id", ondelete="CASCADE"), nullable=False)
    team_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("teams.id"), nullable=False)
    start_season: Mapped[int] = mapped_column(Integer, nullable=False)
    end_season: Mapped[int] = mapped_column(Integer, nullable=False)
    salary: Mapped[int] = mapped_column(BigInteger, nullable=False)
    type: Mapped[str] = mapped_column(String(20), nullable=False)

    career: Mapped["Career"] = relationship(back_populates="contracts")
    team: Mapped["Team"] = relationship(back_populates="contracts")
