import type { Locale } from "./config";

/**
 * `global-error.tsx` matnlari. Bu sahifa har bir sahifaning JS'iga kiradi, shuning uchun tarjima
 * JSON'lari import qilinmaydi (uchala til to'liq yuklanib qolardi). JSON'dagi `errors` bilan mosligini
 * `global-error-messages.test.ts` tekshiradi.
 */
export const GLOBAL_ERROR_MESSAGES: Record<
  Locale,
  { title: string; text: string; retry: string; home: string }
> = {
  uz: {
    title: "Nimadir xato ketdi",
    text: "Sahifani yuklab bo'lmadi. Qayta urinib ko'ring.",
    retry: "Qayta urinish",
    home: "Bosh sahifaga",
  },
  ru: {
    title: "Что-то пошло не так",
    text: "Не удалось загрузить страницу. Попробуйте ещё раз.",
    retry: "Повторить",
    home: "На главную",
  },
  en: {
    title: "Something went wrong",
    text: "The page couldn't be loaded. Please try again.",
    retry: "Try again",
    home: "Go to home page",
  },
  "uz-Cyrl": {
    title: "Нимадир хато кетди",
    text: "Саҳифани юклаб бўлмади. Қайта уриниб кўринг.",
    retry: "Қайта уриниш",
    home: "Бош саҳифага",
  },
};
