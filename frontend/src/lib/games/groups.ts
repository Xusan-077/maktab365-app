import type { GameTopic } from "./api";

export interface GameTopicGroup {
  /** `book:<darslik id>` yoki erkin mavzular uchun `free:<sinf>:<fan slug>`. */
  key: string;
  textbook: GameTopic["textbook"];
  subject: GameTopic["subject"];
  grade: number;
  topics: GameTopic[];
}

export const groupKey = (topic: GameTopic): string =>
  topic.textbook ? `book:${topic.textbook.id}` : `free:${topic.grade}:${topic.subject?.slug ?? ""}`;

/**
 * Mavzularni darslik bo'yicha guruhlaydi (darsliksiz erkin mavzular — sinf va fan bo'yicha).
 * Guruhlar va ichidagi mavzular API tartibida (birinchi uchragan joyida) qoladi: keyingi sahifa
 * yuklanganda yangi mavzular mavjud guruhga qo'shiladi.
 */
export function groupTopicsByTextbook(topics: readonly GameTopic[]): GameTopicGroup[] {
  const groups = new Map<string, GameTopicGroup>();
  for (const topic of topics) {
    const key = groupKey(topic);
    const group = groups.get(key);
    if (group) {
      group.topics.push(topic);
    } else {
      groups.set(key, {
        key,
        textbook: topic.textbook,
        subject: topic.subject,
        grade: topic.grade,
        topics: [topic],
      });
    }
  }
  return [...groups.values()];
}

/** Fan kartasi: fandagi mavzular (ichida darsliklar bo'yicha). Fansiz erkin mavzular — `subject: null`. */
export interface GameSubjectGroup {
  key: string;
  subject: GameTopic["subject"];
  topics: GameTopic[];
}

/** Mavzularni fan bo'yicha guruhlaydi (API tartibida, birinchi uchragan joyida). */
export function groupTopicsBySubject(topics: readonly GameTopic[]): GameSubjectGroup[] {
  const groups = new Map<string, GameSubjectGroup>();
  for (const topic of topics) {
    const key = topic.subject?.slug ?? "";
    const group = groups.get(key);
    if (group) group.topics.push(topic);
    else groups.set(key, { key: key || "free", subject: topic.subject, topics: [topic] });
  }
  return [...groups.values()];
}

/** Darslik ro'yxati ichidagi bob: sarlavhasi va uning mavzulari. */
export interface TopicSection {
  key: string;
  /** Bob nomi; erkin mavzular yoki bobsiz mavzular uchun `null`. */
  title: string | null;
  /** Bobning o'zi o'yin mavzusi bo'lsa — shu mavzu (sarlavha bosiladigan qator bo'ladi). */
  chapter: GameTopic | null;
  topics: GameTopic[];
}

/**
 * Guruh mavzularini boblarga ajratadi (API tartibida: bob, uning mavzulari, keyingi bob).
 * Bob (`chapter_level: 0`) yangi bo'lim ochadi; mavzu (`chapter_level: 1`) o'z bobiga
 * (`parent_chapter`) tushadi — bob o'zi o'ynalmasa ham uning nomi sarlavha bo'ladi.
 */
export function sectionsOf(topics: readonly GameTopic[]): TopicSection[] {
  const sections: TopicSection[] = [];
  const last = () => sections[sections.length - 1];
  for (const topic of topics) {
    if (topic.chapter_level === 0) {
      sections.push({ key: topic.id, title: topic.title, chapter: topic, topics: [] });
      continue;
    }
    const parent = topic.parent_chapter;
    const key = parent?.id ?? "";
    if (last()?.key !== key) {
      sections.push({ key, title: parent?.title ?? null, chapter: null, topics: [] });
    }
    last().topics.push(topic);
  }
  return sections;
}
