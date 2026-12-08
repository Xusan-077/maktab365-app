"""Worker'siz rejimda PPTX tayyorlash so'rovni kutdirmaydi: ish fon oqimiga beriladi."""

from apps.presentations import pptx_services


def test_runs_inline_when_thread_disabled(settings):
    settings.PPTX_RENDER_IN_THREAD = False
    calls = []
    pptx_services._run_detached(calls.append, 1)
    assert calls == [1]


def test_hands_job_to_background_thread(settings, monkeypatch):
    settings.PPTX_RENDER_IN_THREAD = True
    started = []

    class FakeThread:
        def __init__(self, target, daemon, name):
            self.target, self.daemon = target, daemon

        def start(self):
            started.append(self)

    monkeypatch.setattr(pptx_services.threading, "Thread", FakeThread)
    calls = []
    pptx_services._run_detached(calls.append, 1)

    assert calls == []  # so'rov ichida ishlamadi
    assert len(started) == 1 and started[0].daemon
    started[0].target()
    assert calls == [1]
