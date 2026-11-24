"""Analysis worker entry point.

Phase 2 intentionally has no analysis handlers. This module is a readiness probe
that verifies the worker can load configuration and reach the metadata database.
The durable job loop is added with repository ingestion in Phase 3/4.
"""

from __future__ import annotations

import logging

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import get_settings
from app.core.logging import configure_logging
from app.db.session import build_engine

logger = logging.getLogger(__name__)


def main() -> int:
    settings = get_settings()
    configure_logging(settings.log_level)
    logger.info("Analysis worker readiness probe starting")

    engine = build_engine(settings)
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        logger.info("Metadata database reachable: %s", settings.database_url.split("@")[-1])
        logger.info("No analysis handlers are registered in Phase 2; exiting cleanly")
        return 0
    except SQLAlchemyError:
        logger.exception("Metadata database is not reachable")
        return 1
    finally:
        engine.dispose()


if __name__ == "__main__":
    raise SystemExit(main())
