"""Slayd matnlaridan HTML'ni olib tashlash (yozishda). Ko'rsatishda frontend xom HTML ishlatmaydi.

Faqat teg ko'rinishidagi qismlar o'chiriladi: `<b>`, `</p>`, `<img src=x onerror=…>`, `<!-- … -->`.
`$a<b$` kabi matematik matn tegilmaydi (`<` dan keyin harf, so'ng bo'shliq yoki `>` kelishi kerak).
"""

import re
from typing import Any

_COMMENT = re.compile(r"<!--.*?-->", re.DOTALL)
_TAG = re.compile(r"</?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?/?>")
_DANGEROUS_BLOCK = re.compile(r"<(script|style)\b[^>]*>.*?</\1\s*>", re.IGNORECASE | re.DOTALL)


def strip_html(text: str) -> str:
    text = _DANGEROUS_BLOCK.sub("", text)
    text = _COMMENT.sub("", text)
    previous = None
    # Ichma-ich hiyla (`<scr<b>ipt>`) uchun barqarorlashguncha takrorlanadi.
    while previous != text:
        previous = text
        text = _TAG.sub("", text)
    return text


def strip_html_deep(value: Any) -> Any:
    """JSON daraxtidagi barcha satrlarni tozalaydi (kalitlar o'zgarmaydi)."""
    if isinstance(value, str):
        return strip_html(value)
    if isinstance(value, list):
        return [strip_html_deep(item) for item in value]
    if isinstance(value, dict):
        return {key: strip_html_deep(item) for key, item in value.items()}
    return value
