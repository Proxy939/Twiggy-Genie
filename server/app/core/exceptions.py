from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class AppError(Exception):
    """Business-rule failure that is safe to show to API clients and to the agent."""

    status_code = 400
    code = "E_APP"
    headers: dict[str, str] | None = None

    def __init__(self, message: str, code: str | None = None, details: dict | None = None):
        super().__init__(message)
        self.message = message
        self.code = code or self.code
        self.details = details or {}


class NotFoundError(AppError):
    status_code = 404
    code = "E_NOT_FOUND"


class AuthError(AppError):
    status_code = 401
    code = "E_UNAUTHORIZED"
    headers = {"WWW-Authenticate": "Bearer"}


class ConflictError(AppError):
    status_code = 409
    code = "E_CONFLICT"


class RuleError(AppError):
    """A guardrail or validation rule refused the request (allergen, diet, closed, ...)."""

    status_code = 422
    code = "E_VALIDATION"


class UnavailableError(AppError):
    """A dependency (an AI provider) is missing or failing; the client may degrade or retry."""

    status_code = 503
    code = "E_UNAVAILABLE"


class RateLimitedError(AppError):
    status_code = 429
    code = "E_RATE_LIMITED"


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": {"code": exc.code, "message": exc.message, "details": exc.details}},
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        errors = jsonable_encoder(exc.errors(), custom_encoder={Exception: str})
        return JSONResponse(
            status_code=422,
            content={
                "error": {
                    "code": "E_VALIDATION",
                    "message": "Invalid request.",
                    "details": {"errors": errors},
                }
            },
        )
