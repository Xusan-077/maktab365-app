/** O'yin to'liq ekranda; qo'llab-quvvatlanmasa yoki rad etilsa — jim, oddiy oynada davom etadi. */
export function enterFullscreen() {
  const page = document.documentElement;
  if (document.fullscreenElement || typeof page.requestFullscreen !== "function") return;
  void page.requestFullscreen().catch(() => undefined);
}

export function leaveFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
}
