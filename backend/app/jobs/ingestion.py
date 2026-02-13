import httpx
import structlog
from datetime import datetime, timezone
from typing import Optional

from app.config import get_settings
from app.models import RawJob, IngestionResponse
from app.database import get_database

logger = structlog.get_logger()


class JobIngestionEngine:
    """Fetches job postings from EU-focused platforms."""

    def __init__(self):
        self.settings = get_settings()
        self.db = get_database()

    async def ingest_from_arbeitnow(self, max_pages: int = 5) -> IngestionResponse:
        """Fetch jobs from the Arbeitnow API."""
        jobs_fetched = 0
        jobs_new = 0
        jobs_skipped = 0

        async with httpx.AsyncClient(timeout=30.0) as client:
            for page in range(1, max_pages + 1):
                try:
                    response = await client.get(
                        self.settings.arbeitnow_api_url,
                        params={"page": page},
                    )
                    response.raise_for_status()
                    data = response.json()

                    postings = data.get("data", [])
                    if not postings:
                        logger.info("No more jobs found", page=page)
                        break

                    for posting in postings:
                        raw_job = self._parse_arbeitnow_posting(posting)
                        if raw_job is None:
                            jobs_skipped += 1
                            continue

                        jobs_fetched += 1
                        is_new, job_id = await self.db.upsert_job(raw_job)
                        if is_new:
                            jobs_new += 1
                            logger.info("New job ingested", job_id=job_id, title=raw_job.title)
                        else:
                            jobs_skipped += 1

                    # Check if there are more pages
                    if not data.get("links", {}).get("next"):
                        break

                except httpx.HTTPError as e:
                    logger.error("HTTP error during ingestion", page=page, error=str(e))
                    break
                except Exception as e:
                    logger.error("Unexpected error during ingestion", page=page, error=str(e))
                    break

        message = f"Ingestion complete: {jobs_new} new, {jobs_skipped} skipped out of {jobs_fetched} fetched"
        logger.info(message)

        return IngestionResponse(
            jobs_fetched=jobs_fetched,
            jobs_new=jobs_new,
            jobs_skipped=jobs_skipped,
            message=message,
        )

    def _parse_arbeitnow_posting(self, posting: dict) -> Optional[RawJob]:
        """Parse a single Arbeitnow API response into a RawJob."""
        try:
            slug = posting.get("slug", "")
            if not slug:
                return None

            created_at = None
            if posting.get("created_at"):
                try:
                    created_at = datetime.fromtimestamp(
                        posting["created_at"], tz=timezone.utc
                    )
                except (ValueError, TypeError):
                    created_at = datetime.now(timezone.utc)

            return RawJob(
                slug=slug,
                company_name=posting.get("company_name", "Unknown"),
                title=posting.get("title", ""),
                description=posting.get("description", ""),
                url=posting.get("url", f"https://www.arbeitnow.com/view/{slug}"),
                location=posting.get("location", ""),
                tags=posting.get("tags", []),
                remote=posting.get("remote", False),
                created_at=created_at,
                source="arbeitnow",
            )
        except Exception as e:
            logger.error("Failed to parse posting", error=str(e), slug=posting.get("slug"))
            return None
