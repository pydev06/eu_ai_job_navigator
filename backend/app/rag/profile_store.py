from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Optional

import structlog

from app.config import get_settings
from app.models import UserProfile, GitHubRepo

logger = structlog.get_logger()

# Simple singleton — single-user MVP
_profile: Optional[UserProfile] = None
_PROFILE_FILE: Optional[str] = None


def _get_profile_path() -> str:
    global _PROFILE_FILE
    if _PROFILE_FILE is None:
        settings = get_settings()
        data_dir = os.path.join(os.path.dirname(__file__), "..", "data")
        os.makedirs(data_dir, exist_ok=True)
        _PROFILE_FILE = os.path.join(data_dir, "profile.json")
    return _PROFILE_FILE


def _load_profile() -> Optional[UserProfile]:
    path = _get_profile_path()
    if not os.path.exists(path):
        return None
    try:
        with open(path, "r") as f:
            data = json.load(f)
        return UserProfile(**data)
    except Exception as e:
        logger.warning("Failed to load profile", error=str(e))
        return None


def _save_profile(profile: UserProfile):
    path = _get_profile_path()
    with open(path, "w") as f:
        json.dump(profile.model_dump(mode="json"), f, indent=2, default=str)


def get_profile() -> UserProfile:
    """Get the current user profile, creating one if needed."""
    global _profile
    if _profile is None:
        _profile = _load_profile()
    if _profile is None:
        _profile = UserProfile(
            id="default_user",
            created_at=datetime.now(timezone.utc),
        )
        _save_profile(_profile)
    return _profile


def update_resume(resume_text: str, filename: str) -> UserProfile:
    """Update the user's resume text."""
    global _profile
    profile = get_profile()
    profile.resume_text = resume_text
    profile.resume_filename = filename
    profile.resume_uploaded_at = datetime.now(timezone.utc)
    _save_profile(profile)
    _profile = profile
    return profile


def update_github(username: str, repos: list) -> UserProfile:
    """Update the user's GitHub data."""
    global _profile
    profile = get_profile()
    profile.github_username = username
    profile.github_repos = repos
    profile.github_fetched_at = datetime.now(timezone.utc)
    _save_profile(profile)
    _profile = profile
    return profile


def delete_profile() -> bool:
    """Delete user profile data (GDPR)."""
    global _profile
    path = _get_profile_path()
    _profile = None
    if os.path.exists(path):
        os.remove(path)
        logger.info("Deleted user profile")
        return True
    return False
