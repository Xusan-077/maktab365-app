export const queryKeys = {
  me: () => ["me"] as const,
  profileDraft: () => ["me", "draft"] as const,
  mySupport: () => ["my-support"] as const,
};
