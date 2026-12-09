/** Где открыт сайт: нужно, чтобы показать инструкцию «как поставить на экран „Домой“» только тем, кому она подходит. */
export interface InstallEnv {
  /** iPhone или iPad (в том числе iPad, который называет себя Mac). */
  ios: boolean;
  android: boolean;
  /** Сайт уже открыт как установленное приложение (с экрана «Домой»). */
  standalone: boolean;
  /** Именно Safari, а не Chrome, Яндекс Браузер или окно внутри мессенджера: добавить на экран «Домой» надёжно можно только из Safari. */
  safari: boolean;
  /** Окно внутри другого приложения (TikTok, Instagram, VK, Telegram и т. п.): поставить на экран «Домой» отсюда нельзя. */
  inApp: boolean;
}

export interface InstallInput {
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
  /** `navigator.standalone` (Safari) */
  navigatorStandalone?: boolean;
  /** `matchMedia("(display-mode: standalone)").matches` */
  displayModeStandalone?: boolean;
}

/** Браузеры и встроенные окна на iPhone, из которых «На экран „Домой“» либо нет, либо ведёт себя иначе. */
const NOT_SAFARI = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|YaBrowser|YaApp|GSA\/|DuckDuckGo|Brave|FBAN|FBAV|FB_IAB|Instagram|Line\/|VKClient|VK\/|Telegram|WhatsApp|MiuiBrowser|UCBrowser|Snapchat|Twitter|MicroMessenger|musical_ly|BytedanceWebview|TikTok|trill|Pinterest|LinkedInApp/;

/** Встроенные браузеры приложений: из них «На экран „Домой“» недоступно, подсказку про установку там не показываем. */
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|VKClient|VK\/|Telegram|WhatsApp|Snapchat|Twitter|MicroMessenger|musical_ly|BytedanceWebview|TikTok|trill|Pinterest|LinkedInApp|Line\//;

export function detectInstallEnv(i: InstallInput): InstallEnv {
  const ua = i.userAgent || "";
  // iPadOS 13+ в режиме «как на компьютере» называет себя Mac, но у него есть сенсорный экран.
  const ios = /iPhone|iPad|iPod/.test(ua) || (i.platform === "MacIntel" && (i.maxTouchPoints ?? 0) > 1);
  const android = /Android/.test(ua);
  const standalone = i.navigatorStandalone === true || i.displayModeStandalone === true;
  const safari = ios && /Safari/.test(ua) && !NOT_SAFARI.test(ua);
  const inApp = IN_APP.test(ua);
  return { ios, android, standalone, safari, inApp };
}

/** Из браузера: только на клиенте. */
export function readInstallEnv(): InstallEnv {
  const nav = navigator as Navigator & { standalone?: boolean };
  return detectInstallEnv({
    userAgent: nav.userAgent,
    platform: nav.platform,
    maxTouchPoints: nav.maxTouchPoints,
    navigatorStandalone: nav.standalone,
    displayModeStandalone: typeof matchMedia === "function" ? matchMedia("(display-mode: standalone)").matches : false,
  });
}

/** Показывать ли инструкцию: iPhone или iPad, приложение ещё не на экране «Домой». */
export const needsInstallHelp = (e: InstallEnv | null): boolean => !!e && e.ios && !e.standalone;

/** Подсказка про установку на экран «Домой»: только в самом Safari на iPhone/iPad, не в окне другого приложения. */
export const needsInstallBanner = (e: InstallEnv | null): boolean => needsInstallHelp(e) && !e!.inApp;
