"""Tests for the metadata models and job relationship."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.db.models import Analysis, AnalysisJob


def test_analysis_and_job_can_be_persisted(client: TestClient) -> None:
    session_factory = client.app.state.session_factory

    with session_factory() as session:
        analysis = Analysis(
            repo_url="https://github.com/example/repository",
            owner="example",
            repo="repository",
            status="queued",
        )
        session.add(analysis)
        session.flush()

        session.add(AnalysisJob(analysis_id=analysis.id))
        session.commit()

        stored = session.get(Analysis, analysis.id)
        assert stored is not None
        assert stored.job is not None
        assert stored.job.status == "queued"
        assert stored.files == []
