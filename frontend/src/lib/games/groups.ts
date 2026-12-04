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
