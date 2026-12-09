import { describe, expect, it } from "vitest";
import { detectInstallEnv, needsInstallBanner, needsInstallHelp } from "@/lib/install-env";

const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const IPHONE_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.6723.90 Mobile/15E148 Safari/604.1";
const IPHONE_YANDEX = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 YaBrowser/24.10.5.1135.10 Mobile/15E148 Safari/605.1";
const IPHONE_TELEGRAM = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Telegram-iOS";
const IPHONE_APP_WEBVIEW = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0";
const IPAD_AS_MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
const ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const MAC_SAFARI = IPAD_AS_MAC;

describe("Определение, где открыт сайт (для инструкции «На экран Домой»)", () => {
  it("iPhone в Safari: показываем инструкцию", () => {
    const e = detectInstallEnv({ userAgent: IPHONE_SAFARI });
    expect(e).toEqual({ ios: true, android: false, standalone: false, safari: true, inApp: false });
    expect(needsInstallHelp(e)).toBe(true);
  });

  it("iPhone в Chrome, Яндексе и окне мессенджера: iPhone, но не Safari", () => {
    for (const ua of [IPHONE_CHROME, IPHONE_YANDEX, IPHONE_TELEGRAM, IPHONE_APP_WEBVIEW]) {
      const e = detectInstallEnv({ userAgent: ua });
      expect(e.ios).toBe(true);
      expect(e.safari).toBe(false);
      expect(needsInstallHelp(e)).toBe(true);
    }
  });

  it("iPad в режиме «как на компьютере» тоже считается iOS, а настоящий Mac без касаний нет", () => {
    expect(detectInstallEnv({ userAgent: IPAD_AS_MAC, platform: "MacIntel", maxTouchPoints: 5 }).ios).toBe(true);
    expect(detectInstallEnv({ userAgent: MAC_SAFARI, platform: "MacIntel", maxTouchPoints: 0 }).ios).toBe(false);
  });

  it("уже установленное приложение (с экрана «Домой») инструкцию не видит", () => {
    expect(needsInstallHelp(detectInstallEnv({ userAgent: IPHONE_SAFARI, navigatorStandalone: true }))).toBe(false);
    expect(needsInstallHelp(detectInstallEnv({ userAgent: IPHONE_SAFARI, displayModeStandalone: true }))).toBe(false);
  });

  it("Android и компьютер: инструкция для iPhone не нужна", () => {
    const a = detectInstallEnv({ userAgent: ANDROID_CHROME });
    expect(a.android).toBe(true);
    expect(needsInstallHelp(a)).toBe(false);
    expect(needsInstallHelp(detectInstallEnv({ userAgent: MAC_SAFARI, platform: "MacIntel", maxTouchPoints: 0 }))).toBe(false);
    expect(needsInstallHelp(null)).toBe(false);
  });

  it("в окне TikTok и Instagram подсказку про «Домой» не показываем", () => {
    const tiktok = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_35.1.0 BytedanceWebview/d8a21c6";
    const insta = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 330.0.0";
    for (const ua of [tiktok, insta]) {
      const e = detectInstallEnv({ userAgent: ua });
      expect(e.inApp).toBe(true);
      expect(needsInstallBanner(e)).toBe(false);
    }
    expect(needsInstallBanner(detectInstallEnv({ userAgent: IPHONE_SAFARI }))).toBe(true);
  });
});
