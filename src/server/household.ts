import "server-only";
import { z } from "zod";
import { storedSettingsSchema } from "@/lib/schemas";

const planSchema = z.object({
  id: z.string().max(80),
  createdAt: z.string().max(40),
  days: z
    .array(
      z.object({
        index: z.number().int().min(0).max(30),
        entries: z
          .array(
            z.object({
              id: z.string().max(80),
              recipeId: z.string().max(120),
              mealType: z.enum(["breakfast", "lunch", "dinner", "snack"]),
              servings: z.number().min(0).max(100),
              overrides: z.record(z.string().max(80), z.string().max(80)).optional(),
            }),
          )
          .max(12),
      }),
    )
    .max(14),
  settings: storedSettingsSchema,
  productOverrides: z.record(z.string().max(80), z.string().max(80)).optional(),
  warnings: z.array(z.string().max(500)).max(30),
});

const manualSchema = z.object({
  id: z.string().max(80),
  name: z.string().max(120),
  quantity: z.string().max(60),
  price: z.number().min(0).max(1e6),
  storeId: z.string().max(120).nullable(),
  category: z.enum(["meat", "fish", "produce", "dairy", "grocery", "bakery", "other"]),
});

export const sharedStateSchema = z.object({
  plan: planSchema.nullable(),
  shopping: z.object({
    overrides: z.record(z.string().max(80), z.object({ qty: z.number().min(0).max(1e6).optional(), storeId: z.string().max(120).optional(), removed: z.boolean().optional() })),
    checked: z.record(z.string().max(120), z.boolean()),
    checkedAt: z.record(z.string().max(120), z.number()).optional(),
    leftoverAdded: z.record(z.string().max(120), z.number().min(0).max(1e6)).optional(),
    manual: z.array(manualSchema).max(200),
  }),
});

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}
