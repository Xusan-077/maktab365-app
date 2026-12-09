# So'z o'yini — dizayn (2026-12-10, tasdiqlangan)

Til fanlari (ingliz, rus) uchun sinfda proyektor/smartdoskada o'ynaladigan so'z o'yini. Darslik
savollariga emas, alohida so'zlar bazasiga ulanadi.

## Yondashuvlar

- **Tanlandi:** yangi `apps/vocabulary`; topshiriqlar (aralashtirish, harf olib tashlash) serverda
  tayyorlanadi, javob klientda `accepted` ro'yxati bilan tekshiriladi. Muqobil so'zni topish uchun
  butun baza kerak, shuning uchun mantiq serverda.
- Hammasi klientda: butun bazani brauzerga yuborish kerak bo'lardi.
- Tashqi lug'at: aniqroq, lekin katta fayl va litsenziya. Rad etildi; o'rniga o'qituvchining
  «To'g'ri deb hisoblash» tugmasi.

## Qarorlar

- Huquqlar mavjud tartibda: muharrir qo'shadi, tahrirlaydi, import qiladi; o'chirish (ommaviy ham) faqat admin.
- `vocabulary_words`: `(language, word_key)` unikal, `word_key` — kichik harf, ё→е; indeks `(language, level)`.
- Tushib qolgan harf: javobi bazada yagona bo'ladigan pozitsiya afzal; bo'lmasa muqobillar `accepted` ga
  kiradi. Distraktorlar bazadagi boshqa haqiqiy so'zni hosil qilmaydi.
- Probel, defis, apostrof joyida turadi: aralashtirilmaydi va olib tashlanmaydi.
- Natija serverga saqlanmaydi, mavjud o'yinlar statistikasiga qo'shilmaydi.
- Jamoalar 1 (yakka) yoki 2–4; to'rtinchi rang binafsha.
