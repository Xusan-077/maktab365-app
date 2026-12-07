"""`.pptx` → PDF: LibreOffice (headless) bilan, backend image'ida (`Dockerfile`).

Har chaqiruvga alohida vaqtinchalik papka va LibreOffice profili (`-env:UserInstallation`).
Bir vaqtda faqat bitta aylantirish (`conversion_slot`: PostgreSQL advisory lock — gunicorn
jarayonlari va replikalar o'rtasida umumiy navbat; `PPTX_CONVERT_WAIT` s dan ko'p kutsa
`converter_busy`). Vaqt chegarasidan (`PPTX_CONVERT_TIMEOUT`) oshsa butun jarayon guruhi
o'ldiriladi (`soffice` — `soffice.bin` ni ishga tushiruvchi skript).
"""

import os
import shutil
import signal
import subprocess
import tempfile
import threading
import time
from contextlib import contextmanager
from pathlib import Path

import structlog
from django.conf import settings
from django.db import connection

logger = structlog.get_logger(__name__)


class ConvertError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


# Advisory lock kaliti (ixtiyoriy doimiy son; boshqa joyda ishlatilmaydi).
LOCK_KEY = 365_0007
LOCK_POLL_SECONDS = 0.5
_local_lock = threading.Lock()


@contextmanager
def conversion_slot(wait: float | None = None):
    """Aylantirish navbati: bo'sh joy kutiladi, `wait` s da bo'shamasa `converter_busy`."""
    wait = settings.PPTX_CONVERT_WAIT if wait is None else wait
    if connection.vendor != "postgresql":  # pragma: no cover — testlar va prod PostgreSQL
        if not _local_lock.acquire(timeout=wait):
            raise ConvertError("converter_busy")
        try:
            yield
        finally:
            _local_lock.release()
        return
    deadline = time.monotonic() + wait
    with connection.cursor() as cursor:
        while True:
            cursor.execute("SELECT pg_try_advisory_lock(%s)", [LOCK_KEY])
            if cursor.fetchone()[0]:
                break
            if time.monotonic() >= deadline:
                raise ConvertError("converter_busy")
            time.sleep(LOCK_POLL_SECONDS)
    try:
        yield
    finally:
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_unlock(%s)", [LOCK_KEY])


def available() -> bool:
    return shutil.which(settings.SOFFICE_BIN) is not None


def _kill(process: subprocess.Popen) -> None:
    try:
        if hasattr(os, "killpg"):
            os.killpg(process.pid, signal.SIGKILL)
        else:  # pragma: no cover — Windows (lokal)
            process.kill()
    except ProcessLookupError:
        pass


def to_pdf(pptx: bytes) -> bytes:
    binary = shutil.which(settings.SOFFICE_BIN)
    if binary is None:
        raise ConvertError("converter_unavailable")
    with conversion_slot():
        return _convert(binary, pptx)


def _convert(binary: str, pptx: bytes) -> bytes:
    with tempfile.TemporaryDirectory(prefix="pptx-") as tmp:
        folder = Path(tmp)
        source = folder / "deck.pptx"
        source.write_bytes(pptx)
        command = [
            binary,
            f"-env:UserInstallation={(folder / 'profile').as_uri()}",
            "--headless",
            "--norestore",
            "--nolockcheck",
            "--convert-to",
            "pdf",
            "--outdir",
            str(folder),
            str(source),
        ]
        process = subprocess.Popen(  # noqa: S603 — buyruq qat'iy, fayl nomi o'zimizniki
            command,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            start_new_session=True,
        )
        try:
            _out, err = process.communicate(timeout=settings.PPTX_CONVERT_TIMEOUT)
        except subprocess.TimeoutExpired as exc:
            _kill(process)
            process.communicate()
            raise ConvertError("convert_timeout") from exc
        result = folder / "deck.pdf"
        if process.returncode != 0 or not result.exists():
            logger.warning(
                "pptx_convert_failed", returncode=process.returncode, stderr=err[-500:].decode()
            )
            raise ConvertError("convert_failed")
        return result.read_bytes()
