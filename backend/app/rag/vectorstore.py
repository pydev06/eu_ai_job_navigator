from __future__ import annotations

import hashlib
from typing import Dict, List, Optional, Tuple

import chromadb
import structlog
from openai import OpenAI

from app.config import get_settings

logger = structlog.get_logger()


class VectorStore:
    """ChromaDB-backed vector store with OpenAI embeddings."""

    def __init__(self):
        self.settings = get_settings()
        self.chroma_client = chromadb.PersistentClient(
            path=self.settings.chroma_persist_dir
        )
        self.openai_client = OpenAI(api_key=self.settings.openai_api_key)

        # Collections
        self.job_collection = self.chroma_client.get_or_create_collection(
            name="job_descriptions",
            metadata={"hnsw:space": "cosine"},
        )
        self.profile_collection = self.chroma_client.get_or_create_collection(
            name="user_profiles",
            metadata={"hnsw:space": "cosine"},
        )

    def _embed(self, texts: List[str]) -> List[List[float]]:
        """Generate embeddings using OpenAI."""
        # Filter empty strings
        clean_texts = [t if t.strip() else "empty" for t in texts]
        response = self.openai_client.embeddings.create(
            model=self.settings.openai_embedding_model,
            input=clean_texts,
        )
        return [item.embedding for item in response.data]

    def _text_id(self, text: str, prefix: str = "") -> str:
        """Generate a deterministic ID from text content."""
        h = hashlib.md5(text.encode()).hexdigest()[:12]
        return f"{prefix}_{h}" if prefix else h

    # --- Job Description Indexing ---

    def index_jobs(self, jobs: List[Dict]) -> int:
        """Index job descriptions into ChromaDB. Returns count indexed."""
        if not jobs:
            return 0

        ids = []
        documents = []
        metadatas = []

        for job in jobs:
            job_id = job.get("id", "")
            # Build a rich text representation for embedding
            text = self._job_to_text(job)
            ids.append(f"job_{job_id}")
            documents.append(text)
            metadatas.append({
                "job_id": job_id,
                "title": job.get("title", ""),
                "company": job.get("company_name", ""),
                "location": job.get("location", ""),
                "visa": job.get("visa_sponsorship", "unclear"),
                "remote": str(job.get("remote", False)),
            })

        embeddings = self._embed(documents)
        self.job_collection.upsert(
            ids=ids,
            embeddings=embeddings,
            documents=documents,
            metadatas=metadatas,
        )
        logger.info("Indexed jobs into ChromaDB", count=len(ids))
        return len(ids)

    @staticmethod
    def _job_to_text(job: Dict) -> str:
        """Convert a job dict to a searchable text representation."""
        parts = [
            f"Title: {job.get('title', '')}",
            f"Company: {job.get('company_name', '')}",
            f"Location: {job.get('location', '')}",
        ]
        skills = job.get("core_skills", [])
        if skills:
            parts.append(f"Skills: {', '.join(skills)}")
        tags = job.get("tags", [])
        if tags:
            parts.append(f"Tags: {', '.join(tags)}")
        desc = job.get("description", "")
        if desc:
            # Strip HTML and truncate
            import re
            clean = re.sub(r"<[^>]+>", " ", desc)
            clean = re.sub(r"\s+", " ", clean).strip()
            parts.append(f"Description: {clean[:2000]}")
        return "\n".join(parts)

    # --- User Profile Indexing ---

    def index_profile(self, profile_id: str, resume_text: str, github_texts: List[str]) -> int:
        """Index user profile (resume + GitHub) into ChromaDB. Returns chunks indexed."""
        chunks = []
        chunk_ids = []
        chunk_metas = []

        # Resume chunks
        if resume_text:
            resume_chunks = self._chunk_text(resume_text, chunk_size=800, overlap=100)
            for i, chunk in enumerate(resume_chunks):
                chunk_id = f"profile_{profile_id}_resume_{i}"
                chunk_ids.append(chunk_id)
                chunks.append(chunk)
                chunk_metas.append({"profile_id": profile_id, "source": "resume", "chunk_idx": i})

        # GitHub chunks
        for idx, gh_text in enumerate(github_texts):
            if not gh_text.strip():
                continue
            gh_chunks = self._chunk_text(gh_text, chunk_size=800, overlap=100)
            for i, chunk in enumerate(gh_chunks):
                chunk_id = f"profile_{profile_id}_github_{idx}_{i}"
                chunk_ids.append(chunk_id)
                chunks.append(chunk)
                chunk_metas.append({"profile_id": profile_id, "source": "github", "chunk_idx": i})

        if not chunks:
            return 0

        embeddings = self._embed(chunks)
        self.profile_collection.upsert(
            ids=chunk_ids,
            embeddings=embeddings,
            documents=chunks,
            metadatas=chunk_metas,
        )
        logger.info("Indexed profile into ChromaDB", profile_id=profile_id, chunks=len(chunks))
        return len(chunks)

    # --- Similarity Search ---

    def find_matching_jobs(
        self, query_text: str, top_k: int = 10, filters: Optional[Dict] = None
    ) -> List[Tuple[str, float, Dict]]:
        """Find jobs most similar to query text. Returns (job_id, score, metadata)."""
        if self.job_collection.count() == 0:
            return []

        embedding = self._embed([query_text])[0]
        where = filters if filters else None

        results = self.job_collection.query(
            query_embeddings=[embedding],
            n_results=min(top_k, self.job_collection.count()),
            where=where,
            include=["metadatas", "distances", "documents"],
        )

        matches = []
        if results and results["ids"] and results["ids"][0]:
            for i, doc_id in enumerate(results["ids"][0]):
                meta = results["metadatas"][0][i] if results["metadatas"] else {}
                # ChromaDB cosine distance: 0 = identical, 2 = opposite
                distance = results["distances"][0][i] if results["distances"] else 1.0
                similarity = 1.0 - (distance / 2.0)  # Convert to 0-1 similarity
                job_id = meta.get("job_id", doc_id.replace("job_", ""))
                matches.append((job_id, similarity, meta))

        return matches

    def find_profile_context(self, query_text: str, profile_id: str, top_k: int = 5) -> List[str]:
        """Find most relevant profile chunks for a given query."""
        if self.profile_collection.count() == 0:
            return []

        embedding = self._embed([query_text])[0]

        results = self.profile_collection.query(
            query_embeddings=[embedding],
            n_results=min(top_k, self.profile_collection.count()),
            where={"profile_id": profile_id},
            include=["documents", "distances"],
        )

        if results and results["documents"] and results["documents"][0]:
            return results["documents"][0]
        return []

    # --- Utilities ---

    @staticmethod
    def _chunk_text(text: str, chunk_size: int = 800, overlap: int = 100) -> List[str]:
        """Split text into overlapping chunks."""
        if len(text) <= chunk_size:
            return [text]

        chunks = []
        start = 0
        while start < len(text):
            end = start + chunk_size
            chunk = text[start:end]
            if chunk.strip():
                chunks.append(chunk.strip())
            start = end - overlap

        return chunks

    def get_stats(self) -> Dict:
        """Return collection stats."""
        return {
            "job_vectors": self.job_collection.count(),
            "profile_vectors": self.profile_collection.count(),
        }

    def delete_profile(self, profile_id: str) -> int:
        """Delete all vectors for a profile (GDPR). Returns count deleted."""
        try:
            existing = self.profile_collection.get(
                where={"profile_id": profile_id},
                include=[],
            )
            if existing and existing["ids"]:
                self.profile_collection.delete(ids=existing["ids"])
                logger.info("Deleted profile vectors", profile_id=profile_id, count=len(existing["ids"]))
                return len(existing["ids"])
        except Exception as e:
            logger.warning("Failed to delete profile vectors", error=str(e))
        return 0
