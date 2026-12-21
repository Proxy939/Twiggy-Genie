from tests.conftest import assert_snapshot


def test_openapi_contract(api):
    assert_snapshot("openapi", api.get("/openapi.json").json())
