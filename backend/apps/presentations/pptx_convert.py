"""`.pptx` → PDF: LibreOffice (headless) bilan, faqat Celery worker'da (`Dockerfile.worker`).

Har chaqiruvga alohida vaqtinchalik papka va LibreOffice profili (`-env:UserInstallation`) —
parallel task'lar bir-birini qulflamaydi. Vaqt chegarasidan oshsa butun jarayon guruhi o'ldiriladi
(`soffice` — `soffice.bin` ni ishga tushiruvchi skript).
"""

import os
import shutil
import signal
import subprocess
import tempfile
from pathlib import Path

import structlog
from django.conf import settings

logger = structlog.get_logger(__name__)


class ConvertError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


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
