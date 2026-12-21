import uuid
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from app.modules.users.profile import normalize_allergens, normalize_city, normalize_diet

City = Annotated[str, AfterValidator(normalize_city)]
Diet = Annotated[str, AfterValidator(normalize_diet)]
Allergens = Annotated[list[str], AfterValidator(normalize_allergens)]
BudgetInr = Annotated[int, Field(ge=1, le=50000)]


class ProfileUpdate(BaseModel):
    """Partial profile update. Only the fields sent are changed."""

    name: str | None = Field(default=None, max_length=120)
    address_text: str | None = Field(default=None, max_length=500)
    city: City | None = None
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    diet: Diet | None = None
    allergens: Allergens | None = None
    default_budget_inr: BudgetInr | None = None


class ProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str | None
    address_text: str | None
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
