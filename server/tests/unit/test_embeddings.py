import httpx
import pytest

from app.ai.providers import sarvam
from app.core.config import settings
from app.core.exceptions import UnavailableError
from app.modules.search import service

REAL = httpx.AsyncClient


@pytest.mark.parametrize("body", [b"not json", b'{"usage": {}}', b'{"data": []}'])
async def test_malformed_embedding_response_falls_back(monkeypatch, body):
    transport = httpx.MockTransport(lambda request: httpx.Response(200, content=body))
    monkeypatch.setattr(sarvam.httpx, "AsyncClient", lambda **kw: REAL(transport=transport, **kw))
    monkeypatch.setattr(settings, "sarvam_api_key", "test-key")
    with pytest.raises(UnavailableError) as exc:
        await sarvam.embed(["task: search result | query: chicken biryani"])
    assert exc.value.code == "E_EMBEDDINGS"
    assert await service.query_vector("chicken biryani") is None
