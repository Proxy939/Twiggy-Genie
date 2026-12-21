import pytest

from app.core.config import Settings
from app.modules.users.profile import normalize_allergens, normalize_city, normalize_diet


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
