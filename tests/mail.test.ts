import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const sendMailMock = vi.fn(async () => ({ messageId: "x" }));
const createTransport = vi.fn((_opts: unknown) => ({ sendMail: sendMailMock }));
vi.mock("nodemailer", () => ({ default: { createTransport: (o: unknown) => createTransport(o) } }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  sendMailMock.mockClear();
  createTransport.mockClear();
});

describe("выбор провайдера почты", () => {
  it("без настроек почты нет", async () => {
    const { mailProvider } = await import("@/server/mail");
    expect(mailProvider({})).toBeNull();
    expect(mailProvider({ RESEND_API_KEY: "k" })).toBeNull(); // нужен ещё адрес отправителя
    expect(mailProvider({ SMTP_USER: "a@gmail.com" })).toBeNull(); // нужен ещё пароль приложения
  });
  it("Resend нужен ключ и адрес отправителя; SMTP — логин и пароль приложения; при обоих побеждает Resend", async () => {
    const { mailProvider } = await import("@/server/mail");
    expect(mailProvider({ RESEND_API_KEY: "k", MAIL_FROM: "a <a@b.ru>" })).toBe("resend");
    expect(mailProvider({ SMTP_USER: "a@gmail.com", SMTP_PASS: "p" })).toBe("smtp");
    expect(mailProvider({ RESEND_API_KEY: "k", MAIL_FROM: "a <a@b.ru>", SMTP_USER: "a@gmail.com", SMTP_PASS: "p" })).toBe("resend");
  });
  it("подпись отправителя для SMTP: свой MAIL_FROM или имя сервиса + ящик", async () => {
    const { smtpFrom } = await import("@/server/mail");
    expect(smtpFrom({ SMTP_USER: "a@gmail.com" })).toBe("Умная корзина <a@gmail.com>");
    expect(smtpFrom({ SMTP_USER: "a@gmail.com", MAIL_FROM: "Корзина <x@y.ru>" })).toBe("Корзина <x@y.ru>");
  });
});

describe("отправка", () => {
  it("без настроек не отправляет", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("SMTP_USER", "");
    const { sendMail } = await import("@/server/mail");
    expect(await sendMail("u@example.com", "t", "b")).toBe(false);
  });
  it("Resend: правильный запрос; ошибка сервиса → false", async () => {
    vi.stubEnv("RESEND_API_KEY", "key123");
    vi.stubEnv("MAIL_FROM", "Корзина <no-reply@site.ru>");
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { sendMail } = await import("@/server/mail");
    expect(await sendMail("u@example.com", "Тема", "Текст")).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer key123");
    expect(JSON.parse(init.body as string)).toEqual({ from: "Корзина <no-reply@site.ru>", to: ["u@example.com"], subject: "Тема", text: "Текст" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 403 })));
    expect(await sendMail("u@example.com", "Тема", "Текст")).toBe(false);
  });
  it("SMTP: Gmail по умолчанию, порт 465 с шифрованием; сбой → false", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("MAIL_FROM", "");
    vi.stubEnv("SMTP_USER", "owner@gmail.com");
    vi.stubEnv("SMTP_PASS", "abcd efgh ijkl mnop");
    const { sendMail } = await import("@/server/mail");
    expect(await sendMail("u@example.com", "Тема", "Текст")).toBe(true);
    expect(createTransport.mock.calls[0][0]).toMatchObject({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: "owner@gmail.com", pass: "abcd efgh ijkl mnop" } });
    expect(sendMailMock).toHaveBeenCalledWith({ from: "Умная корзина <owner@gmail.com>", to: "u@example.com", subject: "Тема", text: "Текст" });
    sendMailMock.mockRejectedValueOnce(new Error("Invalid login"));
    expect(await sendMail("u@example.com", "Тема", "Текст")).toBe(false);
  });
  it("пароль не попадает в журнал ошибок", async () => {
    vi.stubEnv("SMTP_USER", "owner@gmail.com");
    vi.stubEnv("SMTP_PASS", "SECRET-APP-PASSWORD");
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    sendMailMock.mockRejectedValueOnce(new Error("535 bad credentials"));
    const { sendMail } = await import("@/server/mail");
    await sendMail("u@example.com", "t", "b");
    expect(JSON.stringify(err.mock.calls)).not.toContain("SECRET-APP-PASSWORD");
    err.mockRestore();
  });
});
