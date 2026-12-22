import uuid
from datetime import datetime

from pydantic import BaseModel


class ChatOut(BaseModel):
    id: uuid.UUID
    created_at: datetime
    last_message_at: datetime
    title: str  # the first user message, shortened
