import { afterEach, describe, expect, it, vi } from "vitest";
import { changePasswordSchema, forgotPasswordSchema, resetPasswordSchema } from "@/lib/schemas";

vi.mock("server-only", () => ({}));

describe("схемы смены пароля", () => {
  it("forgot: приводит email к нижнему регистру и отвергает мусор", () => {
    expect(forgotPasswordSchema.parse({ email: "  Anna@Example.COM " }).email).toBe("anna@example.com");
    expect(forgotPasswordSchema.safeParse({ email: "не-почта" }).success).toBe(false);
  });
  it("reset: нужен токен и пароль от 8 символов", () => {
    const token = "a".repeat(43);
    expect(resetPasswordSchema.safeParse({ token, password: "12345678" }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ token, password: "1234567" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token: "коротко", password: "12345678" }).success).toBe(false);
  });
  it("change: новый пароль должен отличаться от текущего и быть не короче 8 символов", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "oldpassword", newPassword: "newpassword" }).success).toBe(true);
    expect(changePasswordSchema.safeParse({ currentPassword: "samepassword", newPassword: "samepassword" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "oldpassword", newPassword: "short" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "", newPassword: "newpassword" }).success).toBe(false);
  });
});

describe("токены сброса пароля", () => {
  it("хэш токена стабилен и не совпадает с самим токеном", async () => {
    const { hashToken } = await import("@/server/password-reset");
    const h = hashToken("secret-token");
    expect(h).toBe(hashToken("secret-token"));
    expect(h).not.toContain("secret");
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken("other")).not.toBe(h);
  });
});

describe("настройки почты и адреса сайта", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("почта считается настроенной только при ключе и адресе отправителя", async () => {
    const { mailConfigured } = await import("@/server/mail");
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("MAIL_FROM", "");
    expect(mailConfigured()).toBe(false);
    vi.stubEnv("RESEND_API_KEY", "key");
    expect(mailConfigured()).toBe(false);
    vi.stubEnv("MAIL_FROM", "Корзина <no-reply@example.com>");
    expect(mailConfigured()).toBe(true);
  });
  it("адрес сайта берётся из настроек, а не из запроса; хвостовые слэши убираются", async () => {
    const { siteUrl } = await import("@/server/password-reset");
    vi.stubEnv("APP_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(siteUrl()).toBeNull();
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "app.vercel.app");
    expect(siteUrl()).toBe("https://app.vercel.app");
    vi.stubEnv("APP_URL", "https://korzina.example/");
    expect(siteUrl()).toBe("https://korzina.example");
  });
});
