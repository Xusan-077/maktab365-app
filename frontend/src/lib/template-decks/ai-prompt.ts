import { FIELD_LIMITS, MAX_ITEMS, MAX_ROWS, MAX_SLIDES, MIN_SLIDES } from "./schema";

/**
 * ChatGPT/Claude'ga beriladigan tayyor prompt. UI matni emas: slayd mazmuni har doim o'zbekcha,
 * shuning uchun prompt ham o'zbekcha va tarjima qilinmaydi. Limitlar `schema.ts` dan olinadi.
 */
export function buildAiPrompt(options?: { subject?: string; grade?: number; topic?: string }) {
  const subject = options?.subject || "geografiya";
  const grade = options?.grade ?? 9;
  const topic = options?.topic || "Okeanlar va dengizlar";
  const limit = (key: string) => FIELD_LIMITS[key]?.max ?? 0;

  return `Sen maktab o'qituvchisisan. Quyidagi mavzu bo'yicha o'quvchilar uchun taqdimot tayyorla va natijani FAQAT bitta JSON ko'rinishida qaytar (izoh, sarlavha yoki \`\`\` belgilarisiz).

Fan: ${subject}
Sinf: ${grade}
Mavzu: ${topic}

JSON tuzilmasi:
{
  "subject": "${subject}",
  "grade": ${grade},
  "topic": "${topic}",
  "slides": [
    { "type": "title",      "title": "", "subtitle": "" },
    { "type": "plan",       "items": [] },
    { "type": "definition", "term": "", "text": "" },
    { "type": "points",     "title": "", "items": [] },
    { "type": "facts",      "title": "", "stats": [{ "value": "", "label": "" }] },
    { "type": "table",      "title": "", "columns": [], "rows": [[]] },
    { "type": "quiz",       "question": "", "options": [], "answer": 0 },
    { "type": "summary",    "items": [] }
  ]
}

Qoidalar:
1. Slaydlar soni ${MIN_SLIDES} dan ${MAX_SLIDES} gacha. Birinchi slayd "title", oxirgisi "summary" bo'lsin.
2. Faqat yuqoridagi 8 ta "type" ishlatiladi; boshqa tur yoki qo'shimcha maydon yozma. Turlarni aralashtir: kamida bitta definition, facts, table va ikkita quiz bo'lsin.
3. Hamma matn o'zbek tilida (lotin yozuvi). HTML teg, Markdown (**, #) va emoji yozma — faqat oddiy matn.
4. Belgi limitlari: sarlavhalar (title, term, facts va table sarlavhasi) ${limit("title")} tagacha; subtitle ${limit("subtitle")} tagacha; plan/points/summary bandi ${limit("items.*")} tagacha; definition "text" ${limit("text")} tagacha; quiz savoli ${limit("question")} tagacha, har variant ${limit("options.*")} tagacha.
5. plan, points va summary'da 1 dan ${MAX_ITEMS} tagacha band (4 tadan ko'p bo'lsa slayd avtomatik ikkiga bo'linadi — shu bilan birga har band qisqa bo'lsin).
6. facts: 1–4 ta {value, label}; "value" qisqa (${limit("stats.*.value")} belgigacha), masalan "71%" yoki "10 994 m".
7. table: 2–5 ustun, 1–${MAX_ROWS} qator; har qatordagi katak soni ustunlar soniga teng; katak ${limit("rows.*.*")} belgigacha (6 tadan ko'p qator ikkiga bo'linadi).
8. quiz: "options" aynan 4 ta; "answer" — to'g'ri variantning tartib raqami 0 dan 3 gacha (0 — birinchi variant). To'g'ri javob variantlar orasida turlicha joylashsin.
9. Faktlar aniq va o'quv dasturiga mos bo'lsin; ishonching komil bo'lmagan raqamni yozma.

Faqat JSON qaytar.`;
}
