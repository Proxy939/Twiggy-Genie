FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /srv

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY alembic.ini ./
COPY migrations ./migrations
COPY scripts ./scripts
COPY app ./app

RUN useradd --create-home appuser
USER appuser

# Hosts such as Render, Railway and Fly inject PORT.
ENV PORT=8000
EXPOSE 8000

# Trust the host's TLS proxy headers, or the /mcp -> /mcp/ redirect points at http://.
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips='*'"]
