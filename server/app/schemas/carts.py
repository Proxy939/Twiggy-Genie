from pydantic import AliasChoices, BaseModel, Field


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
        description="True above the high-value limit: ask the user again before placing."
    )


class AddToCartIn(BaseModel):
    dish_id: str
    quantity: int = Field(default=1, ge=1, le=50, validation_alias=AliasChoices("quantity", "qty"))
    replace_cart: bool = False


class QuantityIn(BaseModel):
    quantity: int = Field(ge=1, le=50, validation_alias=AliasChoices("quantity", "qty"))
