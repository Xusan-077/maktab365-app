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

/** Yig'iq holatda: jami `limit` ta qator (bob qatori ham hisoblanadi) qoladi, bo'sh bo'limlar tushadi. */
export function limitSections(sections: readonly TopicSection[], limit: number): TopicSection[] {
  const result: TopicSection[] = [];
  let left = limit;
  for (const section of sections) {
    if (left <= 0) break;
    const chapterRow = section.chapter ? 1 : 0;
    const topics = section.topics.slice(0, Math.max(0, left - chapterRow));
    left -= chapterRow + topics.length;
    result.push({ ...section, topics });
  }
  return result;
}

/** Bo'limlardagi o'ynasa bo'ladigan qatorlar soni (bob qatori + mavzular). */
export const sectionRows = (sections: readonly TopicSection[]) =>
  sections.reduce((sum, section) => sum + (section.chapter ? 1 : 0) + section.topics.length, 0);
