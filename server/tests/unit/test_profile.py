import pytest

from app.core.config import Settings
from app.modules.users.profile import (
    normalize_allergens,
    normalize_city,
    normalize_diet,
    normalize_phone,
)


def test_allergen_synonyms_map_and_unknown_values_fail():
    assert normalize_allergens(["Peanuts", "milk", "prawn", "wheat"]) == [
        "dairy",
        "gluten",
        "peanut",
        "shellfish",
    ]
    assert normalize_allergens(["nuts"]) == ["peanut", "tree_nut"]
    with pytest.raises(ValueError, match="allowed"):
        normalize_allergens(["sesame"])


def test_diet_and_city():
    assert normalize_diet("Non-Veg") == "nonveg"
    assert normalize_city("bengaluru") == "Bengaluru"
    with pytest.raises(ValueError):
        normalize_diet("pescatarian")


def test_phone_normalises_indian_mobiles_only():
    for raw in ("9876543210", "+91 98765-43210", "09876543210", "919876543210"):
        assert normalize_phone(raw) == "+919876543210", raw
    for bad in ("12345", "5876543210", "+1 9876543210"):
        with pytest.raises(ValueError, match="Indian mobile"):
            normalize_phone(bad)


def test_database_url_handling():
    neon = Settings(
        database_url="postgresql://u:p@ep-x-pooler.ap-southeast-1.aws.neon.tech/db"
        "?sslmode=require&channel_binding=require"
    )
    assert neon.database_url == (
        "postgresql+asyncpg://u:p@ep-x-pooler.ap-southeast-1.aws.neon.tech/db?ssl=require"
    )
    assert neon.db_connect_args == {"statement_cache_size": 0, "prepared_statement_cache_size": 0}
    assert Settings(database_url="postgres://u:p@localhost/db").db_connect_args == {}
