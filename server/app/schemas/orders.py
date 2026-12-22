import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.carts import CartItemOut, CartRestaurant, Notice


class Address(BaseModel):
    address_text: str | None
    city: str
    lat: float
    lng: float
    phone: str | None = None  # default keeps orders placed before phones existed loadable


class PreviewOut(BaseModel):
    confirmation_id: str = Field(description="Pass to place_order only after the user says yes.")
    expires_at: datetime
    restaurant: CartRestaurant
    items: list[CartItemOut]
    total_inr: int
    eta_minutes: int
    high_value: bool = Field(
        description="Total is above the high-value limit; place_order needs confirm_high_value."
    )
    delivery_address: Address = Field(description="From the user's profile; tools can't change it.")
    warnings: list[Notice]


class PlaceOrderIn(BaseModel):
    confirmation_id: str
    confirm_high_value: bool = False


class OrderItemOut(BaseModel):
    dish_id: str
    name: str
    quantity: int
    unit_price_inr: int


class TimelineStep(BaseModel):
    status: str
    at: datetime
    reached: bool


class OrderOut(BaseModel):
    id: uuid.UUID
    status: str
    restaurant: CartRestaurant
    items: list[OrderItemOut]
    total_inr: int
    eta_minutes: int
    eta_remaining_minutes: int
    placed_at: datetime
    cancelled_at: datetime | None
    cancellable: bool
    timeline: list[TimelineStep]
    delivery_address: Address
