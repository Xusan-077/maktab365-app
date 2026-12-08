import type { SlideTypes } from "./types";

/**
 * ChatGPT/Claude'ga nusxalanadigan tayyor prompt (AI API'ga ulanmaydi — admin o'zi nusxalab
 * qo'yadi). UI matni emas: slayd mazmuni har doim o'zbekcha, shuning uchun prompt ham o'zbekcha va
 * tarjima qilinmaydi. Type'lar, namuna JSON va limitlar `slide-types/` API'dan (`describe()`).
 */
export function buildAiPrompt(
  types: SlideTypes,
  options?: { subject?: string; grade?: number; topic?: string },
) {
  const subject = options?.subject || "tarix";
  const grade = options?.grade ?? 8;
  const topic = options?.topic || "Buyuk geografik kashfiyotlar";

  const examples = types.types.map((item) => `    ${JSON.stringify(item.sample)}`).join(",\n");
  const limits = types.types
    .map((item) => {
      const parts = item.fields.map((field) => {
        const optional = field.required ? "" : " (ixtiyoriy)";
        if (field.kind === "text") return `${field.path} ≤ ${field.max} belgi${optional}`;
        if (field.kind === "list") return `${field.path}: ${field.min}–${field.max} ta${optional}`;
        if (field.kind === "boolean") return `${field.path}: true yoki false${optional}`;
        return `${field.path}: ${field.min}–${field.max}${optional}`;
      });
      return `- ${item.type}: ${parts.join("; ")}`;
    })
    .join("\n");
  const names = types.types.map((item) => `"${item.type}"`).join(", ");

  return `Sen maktab o'qituvchisisan. Quyidagi mavzu bo'yicha o'quvchilar uchun taqdimot tayyorla va natijani FAQAT bitta JSON ko'rinishida qaytar (izoh, sarlavha yoki \`\`\` belgilarisiz).

Fan: ${subject}
Sinf: ${grade}
Mavzu: ${topic}

JSON tuzilmasi: { "topic": "${topic}", "slides": [ ... ] }
Har slayd "type" maydoni bilan. Har type'ning namunasi:
[
${examples}
]

Qoidalar:
1. Slaydlar soni ${types.min_slides} dan ${types.max_slides} gacha. Birinchi slayd "${types.first}", oxirgisi "${types.last}" bo'lsin.
2. Faqat shu type'lar: ${names}. Boshqa type yoki namunada yo'q maydon yozma. Type'larni aralashtir, bir xil type ketma-ket kelmasin.
3. Hamma matn o'zbek tilida (lotin yozuvi). HTML teg, Markdown (**, #) va emoji yozma — faqat oddiy matn.
4. Belgi va son chegaralari (oshirib yuborilsa taqdimot qabul qilinmaydi — matnni qisqa va aniq yoz):
${limits}
5. Ro'yxatlarda elementlar soni chegaradan oshmasin; kam bo'lsa ham bo'ladi — bo'sh element yozma.
6. quiz — mavzu bo'yicha 5–6 ta savol ("questions"), true_false — 5–6 ta tasdiq ("statements"): faqat matn, variant va javob yozma. Oxirgi "Rahmat" slaydini yozma — u avtomatik qo'shiladi.
7. Formula maydonlari — LaTeX, $ belgisisiz (masalan \frac{a}{b}). fill_blanks gaplarida bo'sh joy "___". code — qatorlar "\n" bilan. Jadval qatorlari va diagramma qiymatlari soni ustunlar/toifalar soniga teng bo'lsin. Rasmlarda "asset_id": null qoldir — rasmni admin o'zi yuklaydi.
8. Faktlar aniq va o'quv dasturiga mos bo'lsin; ishonching komil bo'lmagan sana yoki raqamni yozma.

Faqat JSON qaytar.`;
}
