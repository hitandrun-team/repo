from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING, Any, Optional

from sqlalchemy import BigInteger, ForeignKey, Integer, String, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.season import CareerSeason
    from app.models.team import Contract
    from app.models.item import CareerPurchase


class Career(Base):
    __tablename__ = "careers"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[Optional[int]] = mapped_column(BigInteger, ForeignKey("users.id"), nullable=True)

    # 선수 기본 정보
    name: Mapped[str] = mapped_column(String(50), nullable=False)
    position: Mapped[str] = mapped_column(String(5), nullable=False)
    role: Mapped[str] = mapped_column(String(10), nullable=False)
    archetype: Mapped[str] = mapped_column(String(30), nullable=False)
    bats: Mapped[str] = mapped_column(String(10), nullable=False)
    throws: Mapped[str] = mapped_column(String(10), nullable=False)

    # 잠재력
    potential: Mapped[str] = mapped_column(String(5), nullable=False)

    # 커리어 상태
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    retire_reason: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    # 재현·검증
    seed: Mapped[str] = mapped_column(String(255), nullable=False)
    engine_version: Mapped[str] = mapped_column(String(20), nullable=False)
    rules_version: Mapped[str] = mapped_column(String(20), nullable=False)

    # 은퇴 후 진로
    post_career: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    post_career_chosen_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)

    # 타임스탬프
    created_at: Mapped[datetime] = mapped_column(nullable=False, server_default=func.now())
    retired_at: Mapped[Optional[datetime]] = mapped_column(nullable=True)

    user: Mapped[Optional["User"]] = relationship(back_populates="careers")
    save: Mapped[Optional["CareerSave"]] = relationship(back_populates="career", uselist=False)
    seasons: Mapped[list["CareerSeason"]] = relationship(back_populates="career")
    contracts: Mapped[list["Contract"]] = relationship(back_populates="career")
    purchases: Mapped[list["CareerPurchase"]] = relationship(back_populates="career")


class CareerSave(Base):
    __tablename__ = "career_saves"

    career_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("careers.id", ondelete="CASCADE"), primary_key=True)
    save_version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    actions: Mapped[list[Any]] = mapped_column(JSONB, nullable=False, server_default="'[]'")
    snapshot: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    verified_until: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(nullable=False, server_default=func.now(), onupdate=func.now())

    career: Mapped["Career"] = relationship(back_populates="save")
