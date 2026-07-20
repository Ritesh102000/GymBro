FROM python:3.13-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
RUN apt-get update \
 && apt-get install -y --no-install-recommends libzbar0 tesseract-ocr \
 && rm -rf /var/lib/apt/lists/* \
 && addgroup --system worker && adduser --system --ingroup worker worker
WORKDIR /app
COPY --from=ghcr.io/astral-sh/uv:0.9.21 /uv /uvx /bin/
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
COPY worker ./worker
USER worker
CMD ["/app/.venv/bin/python", "-m", "worker.main"]
