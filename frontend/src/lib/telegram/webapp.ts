/** `telegram-web-app.js` ning ishlatiladigan qismi (qo'shimcha paket o'rnatilmaydi). */
export interface TelegramWebApp {
  initData: string;
  version: string;
  platform: string;
  themeParams: unknown;
  ready(): void;
  expand(): void;
  isVersionAtLeast(version: string): boolean;
  openLink(url: string, options?: { try_instant_view?: boolean }): void;
  downloadFile?(
    params: { url: string; file_name: string },
    callback?: (accepted: boolean) => void,
  ): void;
  close(): void;
  BackButton: {
    show(): void;
    hide(): void;
    onClick(handler: () => void): void;
    offClick(handler: () => void): void;
  };
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

/** Mini App ichida bo'lmasa (yoki skript hali yuklanmagan bo'lsa) `null`. */
export const getWebApp = (): TelegramWebApp | null =>
  typeof window === "undefined" ? null : (window.Telegram?.WebApp ?? null);

let loading: Promise<TelegramWebApp | null> | null = null;

/** Skriptni bir marta yuklaydi (parallel chaqiruvlar bitta so'rovni bo'lishadi); xatoda `null`. */
export function loadWebApp(src: string): Promise<TelegramWebApp | null> {
  const existing = getWebApp();
  if (existing) return Promise.resolve(existing);
  loading ??= new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve(getWebApp());
    script.onerror = () => {
      loading = null;
      resolve(null);
    };
    document.head.append(script);
  });
  return loading;
}
