import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type AdminSubject = Schemas["SubjectAdmin"];
export type AdminSubjectInput = Schemas["SubjectAdminRequest"];
export type AdminSubjectPatch = Schemas["PatchedSubjectAdminRequest"];
export type AdminUser = Schemas["UserAdmin"];
export type AdminUserCreated = Schemas["UserAdminCreated"];
export type AdminUserInput = Schemas["UserAdminCreateRequest"];
export type AdminUserPatch = Schemas["PatchedUserAdminUpdateRequest"];
export type UserRole = AdminUser["role"];
export type UserStatus = "active" | "blocked";
/** Ro'yxat tartibi; standart — yangi qo'shilganlar oldin. */
export type UserSort = "newest" | "oldest" | "active" | "inactive";
export type UsersDashboard = Schemas["UsersDashboard"];
export type UsersDashboardPeriod = 7 | 30 | 90;
export type AdminChapter = Schemas["Chapter"];
export type AdminChapterInput = Schemas["ChapterRequest"];
/** Bo'lim prezentatsiyasi (PDF slaydlar): nom, slaydlar soni, hajm; yo'q bo'lsa `null`. */
export type AdminSlides = NonNullable<AdminChapter["slides"]>;
export type AdminDashboard = Schemas["AdminDashboard"];
export type AuditEntry = Schemas["AuditEntry"];
export type AdminOverview = Schemas["AdminOverview"];
export type AdminOverviewPeriod = 7 | 30 | 90;
export type BooksDashboard = Schemas["BooksDashboard"];
export type BooksDashboardPeriod = 7 | 30 | 90;
/** Darslik qatorining umumiy maydonlari (top, kamchiliklar). */
export type BooksDashboardBook = Omit<Schemas["BooksDashboardAttention"], "problems">;
export type BooksCoverageGrade = Schemas["BooksCoverageGrade"];
export type AdminGameDashboard = Schemas["GameDashboard"];
export type GameDashboardPeriod = 7 | 30 | 90;
/** Qamrovdagi mavzu: darslik ochilganda alohida so'raladi. */
export type AdminGameCoverageTopic = Schemas["GameDashboardCoverageTopic"];
export type UploadResult = Schemas["UploadResult"];
export type UploadKind = Schemas["UploadRequestKindEnum"];
export type AdminPdfBook = Schemas["PdfBookAdmin"];
export type AdminPdfBookInput = Schemas["PdfBookAdminRequest"];
export type AdminPdfBookPatch = Schemas["PatchedPdfBookAdminRequest"];
export type PdfUploadPlan = Schemas["PdfUploadPlan"];
export type PdfUploadPart = Schemas["PdfUploadPartRequest"];
export type PdfBookStatus = Schemas["PdfBookAdminStatusEnum"];
export type AdminSupportMessage = Schemas["SupportAdmin"];
export type AdminSupportPatch = Schemas["PatchedSupportAdminRequest"];
export type AdminSupportSummary = Schemas["SupportSummary"];
export type SupportStatus = AdminSupportMessage["status"];
export type SupportMessageKind = AdminSupportMessage["kind"];
export type BookStatus = "published" | "draft";
/** Mavzu testi savoli (aniq 4 variant, aniq 1 to'g'ri javob). */
export type AdminQuestion = Schemas["QuestionAdmin"];
export type AdminQuestionInput = Schemas["QuestionAdminRequest"];
export type AdminQuestionPatch = Schemas["PatchedQuestionAdminRequest"];
export type QuestionDifficulty = Schemas["DifficultyEnum"];
export type QuestionImportItem = Schemas["QuestionImportItemRequest"];
export type QuestionImportResult = Schemas["QuestionImportResult"];

export interface Page<T> {
  count: number;
  results: T[];
}

/** Ro'yxat so'rovi: URL search params bilan bir xil shakl (`list-params.ts`). */
export interface BookListParams {
  page?: number;
  search?: string;
  grade?: number;
  subject?: string;
  status?: BookStatus;
  language?: "uz" | "ru" | "en";
  ordering?: string;
}

/** Foydalanuvchilar ro'yxati so'rovi (URL search params bilan bir xil shakl, `user-params.ts`). */
export interface UserListParams {
  page?: number;
  search?: string;
  role?: UserRole;
  status?: UserStatus;
  sort?: UserSort;
  /** Maktab id (Maktablar sahifasi). */
  school?: string;
}

export const PAGE_SIZE = 20;

/** O'yin mavzusi (admin): darslik bo'limiga bog'liq yoki erkin. */
export type AdminGameTopic = Schemas["GameTopicAdmin"];
export type GameTopicKind = AdminGameTopic["kind"];
export type GameTopicCreateInput = Schemas["GameTopicCreateRequest"];
export type GameTopicPatch = Schemas["PatchedGameTopicUpdateRequest"];

/** "Xabarlar" filtrlari (URL'da: `?holat=&tur=&kitob=&bet=`). `status` berilmasa — spam'siz hammasi. */
export interface SupportListParams {
  page?: number;
  status?: SupportStatus;
  kind?: SupportMessageKind;
  pdfBook?: string;
}
