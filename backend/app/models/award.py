from __future__ import annotations

from typing import TYPE_CHECKING, Optional

from sqlalchemy import BigInteger, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.season import CareerSeason


class Award(Base):
    __tablename__ = "awards"
    __table_args__ = (
        UniqueConstraint("code", name="uq_awards_code"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(50), nullable=False)
    name: Mapped[str] = mapped_column(String(30), nullable=False)
    scope: Mapped[str] = mapped_column(String(30), nullable=False)

    season_awards: Mapped[list["SeasonAward"]] = relationship(back_populates="award")


class SeasonAward(Base):
    __tablename__ = "season_awards"

    career_season_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("career_seasons.id", ondelete="CASCADE"), primary_key=True)
    award_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("awards.id"), primary_key=True)
    detail: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)

    career_season: Mapped["CareerSeason"] = relationship(back_populates="awards")
    award: Mapped["Award"] = relationship(back_populates="season_awards")
