import uuid
from datetime import datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, Field

from app.schemas.users import Allergens, BudgetInr, City, Diet, MeOut, Phone


def _normalize_email(value: str) -> str:
    value = value.strip().lower()
    local, _, domain = value.partition("@")
    if not local or "." not in domain or " " in value:
        raise ValueError("not a valid email address")
    return value


Email = Annotated[str, Field(max_length=320), AfterValidator(_normalize_email)]


class SignupIn(BaseModel):
    email: Email
    password: str = Field(min_length=8, max_length=128)
    city: City
    diet: Diet
    allergens: Allergens = []
    name: str | None = Field(default=None, max_length=120)
    address_text: str | None = Field(default=None, max_length=500)
    phone: Phone | None = None
    default_budget_inr: BudgetInr | None = None


class LoginIn(BaseModel):
    email: Annotated[str, Field(max_length=320), AfterValidator(lambda v: v.strip().lower())]
    password: str = Field(max_length=128)


class SessionOut(BaseModel):
    token: str
    user: MeOut


class EvalTokenIn(BaseModel):
    """The brief's evaluation contract. Do not rename or remove fields."""

    diet: Diet
    allergens: Allergens = []
    city: City
    budget: BudgetInr | None = None


class TokenOut(BaseModel):
    token: str


class McpTokenOut(BaseModel):
    id: uuid.UUID
    token: str  # shown once; only its hash is stored
    kind: str
    created_at: datetime
