import { describe, expect, it } from "vitest";
import { registerSchema } from "@/lib/schemas";

const base = { email: "a@example.com", password: "Passw0rd!x", name: "Аня" };

describe("согласие при регистрации", () => {
  it("без согласия регистрация не проходит", () => {
    expect(registerSchema.safeParse(base).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, consent: false }).success).toBe(false);
  });
  it("с согласием проходит", () => {
    expect(registerSchema.safeParse({ ...base, consent: true }).success).toBe(true);
  });
});
