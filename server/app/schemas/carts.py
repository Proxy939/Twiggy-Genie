import uuid
from datetime import datetime
from typing import Annotated

from pydantic import AliasChoices, BaseModel, Field, StringConstraints


class Notice(BaseModel):
    code: str
    message: str


class CartRestaurant(BaseModel):
    id: str
    name: str
    is_open: bool


class CartItemOut(BaseModel):
    dish_id: str
    name: str
    quantity: int
    unit_price_inr: int
    line_total_inr: int
    veg_type: str
    spice_level: int
    allergens: list[str]


class CartOut(BaseModel):
    restaurant: CartRestaurant | None
    items: list[CartItemOut]
    total_inr: int = Field(description="Sum of line totals. There are no fees or taxes.")
    eta_minutes: int | None
    warnings: list[Notice]
    requires_reconfirmation: bool = Field(
        description="True above the high-value limit or profile budget: "
        "ask the user again before placing."
    )


class AddToCartIn(BaseModel):
    dish_id: str
    quantity: int = Field(default=1, ge=1, le=50, validation_alias=AliasChoices("quantity", "qty"))
    replace_cart: bool = False


class QuantityIn(BaseModel):
    quantity: int = Field(ge=1, le=50, validation_alias=AliasChoices("quantity", "qty"))


# Group orders (REST only; the MCP tools keep CartOut/CartItemOut).
class ShareOut(BaseModel):
    token: str
    cart_id: uuid.UUID


class JoinIn(BaseModel):
    token: str = Field(min_length=1, max_length=100)


class JoinOut(BaseModel):
    cart_id: uuid.UUID
    is_owner: bool


class GroupItemIn(BaseModel):
    dish_id: str
    quantity: int = Field(default=1, ge=1, le=50, validation_alias=AliasChoices("quantity", "qty"))


class GroupMember(BaseModel):
    user_id: uuid.UUID
    name: str
    is_owner: bool


class GroupItemOut(CartItemOut):
    added_by_user_id: uuid.UUID
    added_by_name: str
    mine: bool


class GroupCartOut(CartOut):
    items: list[GroupItemOut]
    cart_id: uuid.UUID | None
    status: str
    is_owner: bool
    owner_name: str
    link_active: bool
    members: list[GroupMember] = Field(description="The owner first, then members by join time.")
    order_id: uuid.UUID | None = None  # set once the owner placed the order


class GroupMessageIn(BaseModel):
    body: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class GroupMessageOut(BaseModel):
    id: int
    sender_name: str
    mine: bool
    genie: bool
    body: str
    created_at: datetime


class GroupChatOut(BaseModel):
    messages: list[GroupMessageOut] = Field(description="The last 100 messages, oldest first.")
    read_only: bool = Field(description="True once the order was placed.")
    genie_error: str | None = Field(
        default=None, description="Why Genie didn't answer an @genie message, if it didn't."
    )
