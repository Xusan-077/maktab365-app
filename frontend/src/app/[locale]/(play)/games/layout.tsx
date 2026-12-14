import { TeacherGate } from "@/components/games/TeacherOnly";

/** O'yinlar faqat ustoz akkauntiga (API ham shunday). */
export default function GamesLayout({ children }: { children: React.ReactNode }) {
  return <TeacherGate>{children}</TeacherGate>;
}
