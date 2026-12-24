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
    over_budget: bool = Field(
        default=False,
        description="Total is above the profile default budget; "
        "place_order needs confirm_over_budget.",
    )
    budget_inr: int | None = Field(
        default=None,
        description="The user's profile default_budget_inr, when set.",
    )
    delivery_address: Address = Field(description="From the user's profile; tools can't change it.")
    warnings: list[Notice]


class PlaceOrderIn(BaseModel):
    confirmation_id: str
    confirm_high_value: bool = False
    confirm_over_budget: bool = False


class OrderItemOut(BaseModel):
    dish_id: str
    name: str
    quantity: int
    unit_price_inr: int


class TimelineStep(BaseModel):
    status: str
    at: datetime
    reached: bool


class ReceiptItem(BaseModel):
    dish_id: str
    name: str
    quantity: int
    unit_price_inr: int
    line_total_inr: int
    added_by_name: str | None = None


class Receipt(BaseModel):
    order_id: uuid.UUID
    placed_at: datetime
    placed_at_ist: str
    restaurant_name: str
    restaurant_city: str
    items: list[ReceiptItem]
    subtotal_inr: int
    delivery_fee_inr: int = 0
    total_inr: int
    payment_mode: str = "Pay on delivery (demo)"
    delivery_address: Address
    eta_minutes: int
    status: str = Field(description="Status when this receipt was built.")


class OrderGroup(BaseModel):
    cart_id: uuid.UUID
    owner_name: str
    is_owner: bool


class OrderOut(BaseModel):
    id: uuid.UUID
    status: str
    restaurant: CartRestaurant
    items: list[OrderItemOut]
    total_inr: int
    eta_minutes: int
    eta_remaining_minutes: int = Field(
        description="Minutes left in the demo delivery simulation (SIM_SPEED, SIM_MAX_MINUTES). "
        "eta_minutes is the delivery estimate."
    )
    placed_at: datetime
    cancelled_at: datetime | None
    cancellable: bool
    timeline: list[TimelineStep]
    delivery_address: Address
    receipt: Receipt
    group: OrderGroup | None = Field(
        default=None, description="Set for group orders; only the owner can cancel."
    )
