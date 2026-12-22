import uuid
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, field_validator

from app.modules.users.profile import (
    normalize_allergens,
    normalize_city,
    normalize_diet,
    normalize_phone,
)

City = Annotated[str, AfterValidator(normalize_city)]
Phone = Annotated[str, AfterValidator(normalize_phone)]
Diet = Annotated[str, AfterValidator(normalize_diet)]
Allergens = Annotated[list[str], AfterValidator(normalize_allergens)]
BudgetInr = Annotated[int, Field(ge=1, le=50000)]


class ProfileUpdate(BaseModel):
    """Partial profile update. Only the fields sent are changed."""

    name: str | None = Field(default=None, max_length=120)
    address_text: str | None = Field(default=None, max_length=500)
    phone: Phone | None = Field(default=None, description="Indian mobile; null clears it.")
    city: City | None = None
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    diet: Diet | None = None
    allergens: Allergens | None = None
    default_budget_inr: BudgetInr | None = None

    @field_validator("city", "diet", "allergens")
    @classmethod
    def _required_not_null(cls, value):
        # Runs only for fields that were sent: omit a field to keep it, never send null.
        if value is None:
            raise ValueError("cannot be null; omit the field to keep the current value")
        return value


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str | None
    address_text: str | None
    phone: str | None
    city: str
    lat: float | None
    lng: float | None
    diet: str
    allergens: list[str]
    default_budget_inr: int | None


class MeOut(BaseModel):
    id: uuid.UUID
    email: str | None
    is_eval_user: bool
    profile: ProfileOut
