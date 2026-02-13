from __future__ import annotations

import base64
from typing import List, Optional

import httpx
import structlog

from app.config import get_settings
from app.models import GitHubRepo

logger = structlog.get_logger()


class GitHubIngestionEngine:
    """Fetches public GitHub repos and READMEs for a user."""

    def __init__(self):
        self.settings = get_settings()
        self.headers = {"Accept": "application/vnd.github.v3+json"}
        if self.settings.github_token:
            self.headers["Authorization"] = f"Bearer {self.settings.github_token}"

    async def fetch_user_repos(
        self, username: str, max_repos: int = 10
    ) -> List[GitHubRepo]:
        """Fetch top repos for a GitHub user, sorted by stars."""
        repos_url = f"{self.settings.github_api_url}/users/{username}/repos"
        params = {
            "type": "owner",
            "sort": "stars",
            "direction": "desc",
            "per_page": min(max_repos, 30),
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(repos_url, headers=self.headers, params=params)
            if resp.status_code == 404:
                raise ValueError(f"GitHub user '{username}' not found")
            if resp.status_code == 403:
                raise ValueError("GitHub API rate limit exceeded. Try again later or set GITHUB_TOKEN.")
            resp.raise_for_status()

            raw_repos = resp.json()
            github_repos: List[GitHubRepo] = []

            for repo_data in raw_repos[:max_repos]:
                if repo_data.get("fork"):
                    continue

                readme_text = await self._fetch_readme(client, repo_data["full_name"])

                repo = GitHubRepo(
                    name=repo_data["name"],
                    full_name=repo_data["full_name"],
                    description=repo_data.get("description") or "",
                    url=repo_data["html_url"],
                    language=repo_data.get("language"),
                    stars=repo_data.get("stargazers_count", 0),
                    topics=repo_data.get("topics", []),
                    readme_text=readme_text,
                )
                github_repos.append(repo)
                logger.info(
                    "Fetched repo",
                    repo=repo.full_name,
                    language=repo.language,
                    has_readme=bool(readme_text),
                )

            return github_repos

    async def _fetch_readme(self, client: httpx.AsyncClient, full_name: str) -> str:
        """Fetch README content for a repo. Returns empty string if not found."""
        readme_url = f"{self.settings.github_api_url}/repos/{full_name}/readme"
        try:
            resp = await client.get(readme_url, headers=self.headers)
            if resp.status_code != 200:
                return ""

            data = resp.json()
            content = data.get("content", "")
            encoding = data.get("encoding", "")

            if encoding == "base64" and content:
                decoded = base64.b64decode(content).decode("utf-8", errors="replace")
                # Truncate very long READMEs
                return decoded[:5000]
            return ""
        except Exception as e:
            logger.warning("Failed to fetch README", repo=full_name, error=str(e))
            return ""
