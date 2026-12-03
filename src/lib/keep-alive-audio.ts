/**
 * Телефон замораживает свёрнутую страницу, и таймер молчит. Пока идёт таймер, страница тихо «играет» беззвучную дорожку:
 * для браузера это воспроизведение звука, и страница остаётся живой. Когда таймер выходит, в этом же плеере звучит сигнал.
 * Запускать нужно из нажатия кнопки (так требует iPhone).
 */
function wav(samples: Float32Array, rate: number): string {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const w = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  w(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  w(36, "data");
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true));
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

let el: HTMLAudioElement | null = null;
let silentUrl = "";
let alarmUrl = "";
let wanted = false;

function ensure(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  if (!el) {
    const rate = 16000;
    silentUrl = wav(new Float32Array(rate), rate);
    const beep = new Float32Array(Math.floor(rate * 2.4));
    for (const start of [0, 0.5, 1, 1.5]) {
      for (let i = 0; i < rate * 0.3; i++) {
        const t = i / rate;
        beep[Math.floor(start * rate) + i] = Math.sin(2 * Math.PI * 880 * t) * 0.6 * Math.min(1, t * 80, (0.3 - t) * 80);
      }
    }
    alarmUrl = wav(beep, rate);
    el = new Audio(silentUrl);
    el.loop = true;
    el.addEventListener("ended", () => {
      if (wanted && el) {
        el.loop = true;
        el.src = silentUrl;
        void el.play().catch(() => {});
      }
    });
  }
  return el;
}

/** Начать «держать страницу живой» (из нажатия кнопки). */
export function startKeepAlive(): void {
  const a = ensure();
  if (!a) return;
  wanted = true;
  if (a.paused) {
    a.loop = true;
    a.src = silentUrl;
    void a.play().catch(() => {});
  }
}

/** Больше не нужно; сигнал, если он сейчас звучит, доигрывает до конца. */
export function stopKeepAlive(): void {
  wanted = false;
  if (el && el.loop) el.pause();
}

/** Сигнал таймера через плеер (слышен и при свёрнутой странице); после сигнала снова тишина, пока нужен таймер. */
export function playAlarmViaPlayer(): Promise<boolean> {
  const a = ensure();
  if (!a) return Promise.resolve(false);
  a.loop = false;
  a.src = alarmUrl;
  a.volume = 1;
  return a.play().then(() => true, () => false);
}
