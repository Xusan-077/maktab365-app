"""«Type bo'yicha chizish»: shablon (`.pptx`) faqat fon va bezak beradi, slaydni kod chizadi.

- `registry.py` — type nomi → (schema, renderer, namuna JSON). Yagona manba.
- `kinds/*.py` — har type: Pydantic schema + `render(ctx, slide)` + namuna.
- `geometry.py` (foizdagi qutilar), `text.py` (matn sig'dirish), `style.py` (temadan yoki
  shablon shakllaridan ranglar va shriftlar), `canvas.py` (karta, matn, doira, chiziq),
  `background.py` (fon: `content`/`title` maketi yoki Canva slaydlari), `render.py` (taqdimot).
- `validate.py` — JSON tekshiruvi (yo'l → barqaror kodlar, `deck_rules` bilan bir xil format).

Hujjat: `docs/pptx-templates.md`.
"""
