from __future__ import annotations

from typing import TYPE_CHECKING, Any

from sqlalchemy import BigInteger, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.career import Career


class Item(Base):
    __tablename__ = "items"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    category: Mapped[str] = mapped_column(String(30), nullable=False)
    price: Mapped[int] = mapped_column(BigInteger, nullable=False)
    effect: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    available_phase: Mapped[str] = mapped_column(String(30), nullable=False)

    purchases: Mapped[list["CareerPurchase"]] = relationship(back_populates="item")


class CareerPurchase(Base):
    __tablename__ = "career_purchases"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    career_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("careers.id", ondelete="CASCADE"), nullable=False)
    item_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("items.id"), nullable=False)
    season_no: Mapped[int] = mapped_column(Integer, nullable=False)
    phase: Mapped[str] = mapped_column(String(30), nullable=False)
    price_paid: Mapped[int] = mapped_column(BigInteger, nullable=False)

    career: Mapped["Career"] = relationship(back_populates="purchases")
    item: Mapped["Item"] = relationship(back_populates="purchases")
