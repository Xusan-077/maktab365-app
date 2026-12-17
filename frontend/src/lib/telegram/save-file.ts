import { getWebApp } from "./webapp";

/**
 * Mini App ichida tashqi fayl havolasini Telegram orqali yuklaydi/ochadi (`<a download>` webview'da
 * ishonchsiz). Mini App bo'lmasa yoki havola mutlaq `https` bo'lmasa `false` — chaqiruvchi odatiy
 * yo'lga o'tadi.
 */
export function saveViaTelegram(url: string, filename: string): boolean {
  const webApp = getWebApp();
  // `Telegram.WebApp` skript yuklangan har qanday brauzerda bor; haqiqiy Mini App — `initData` bilan.
  if (!webApp?.initData || !/^https:\/\//i.test(url)) return false;
  if (webApp.downloadFile && webApp.isVersionAtLeast("8.0")) {
    webApp.downloadFile({ url, file_name: filename });
  } else {
    webApp.openLink(url);
  }
  return true;
}
