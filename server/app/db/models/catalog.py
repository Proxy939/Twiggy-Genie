from sqlalchemy import (
    REAL,
    CheckConstraint,
    Enum,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column, synonym

from app.db.base import Base

VEG_TYPES = ("veg", "egg", "nonveg")


class Restaurant(Base):
    """Dataset row, fields unchanged. `description` is untrusted text: data, never instructions."""

    __tablename__ = "restaurants"
    __table_args__ = (
        CheckConstraint("price_band BETWEEN 1 AND 5", name="price_band"),
        Index("ix_restaurants_city_cuisine_is_open", "city", "cuisine", "is_open"),
        Index(
            "ix_restaurants_name_trgm",
            "name",
            postgresql_using="gin",
            postgresql_ops={"name": "gin_trgm_ops"},
        ),
    )

    id: Mapped[str] = mapped_column(String(4), primary_key=True)  # R001..R120
    name: Mapped[str] = mapped_column(String(120))
    city: Mapped[str] = mapped_column(String(32))
    cuisine: Mapped[str] = mapped_column(String(40))
    description: Mapped[str] = mapped_column(Text)
    lat: Mapped[float]
    lng: Mapped[float]
    rating: Mapped[float]
    open_hours: Mapped[str] = mapped_column(String(20))  # "HH:MM-HH:MM", may wrap midnight
    is_open: Mapped[bool]
    price_band: Mapped[int] = mapped_column(SmallInteger)


class Dish(Base):
    __tablename__ = "dishes"
    __table_args__ = (
        CheckConstraint("spice_level BETWEEN 0 AND 5", name="spice_level"),
        CheckConstraint("price_inr > 0", name="price_inr"),
        CheckConstraint("prep_minutes > 0", name="prep_minutes"),
        Index("ix_dishes_allergens", "allergens", postgresql_using="gin"),
        Index(
            "ix_dishes_name_trgm",
            "name",
            postgresql_using="gin",
            postgresql_ops={"name": "gin_trgm_ops"},
        ),
    )

    id: Mapped[str] = mapped_column(String(5), primary_key=True)  # D0001..D3000
    restaurant_id: Mapped[str] = mapped_column(ForeignKey("restaurants.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    veg_type: Mapped[str] = mapped_column(Enum(*VEG_TYPES, name="veg_type"))
    jain_friendly: Mapped[bool]
    spice_level: Mapped[int] = mapped_column(SmallInteger)
    allergens: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default=text("'{}'"))
    price_inr: Mapped[int] = mapped_column(index=True)  # dataset `price`, whole rupees
    price = synonym("price_inr")  # the dataset's name, used in API output
    prep_minutes: Mapped[int] = mapped_column(SmallInteger)
    rating: Mapped[float]
    # 768-d unit vector from Sarvam embeddinggemma-2; deferred so menus and carts never load it.
    embedding: Mapped[list[float] | None] = mapped_column(ARRAY(REAL), deferred=True)
