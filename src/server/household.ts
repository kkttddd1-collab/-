import "server-only";
import { z } from "zod";
import { PANTRY_GROUPS } from "@/lib/labels";
import { storedSettingsSchema } from "@/lib/schemas";

/** Запись-словарь с ограничением числа ключей (чтобы участник не раздувал общие данные). */
const capped = <T extends z.ZodType>(value: T, max: number) =>
  z
    .record(z.string().max(120), value)
    .refine((o) => Object.keys(o).length <= max, "Слишком много записей");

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
              overrides: z
                .record(z.string().max(80), z.string().max(80))
                .optional(),
              custom: z
                .object({
                  name: z.string().max(80).optional(),
                  timeMin: z.number().min(0).max(1000).optional(),
                  kcal: z.number().min(0).max(10000).optional(),
                  protein: z.number().min(0).max(1000).optional(),
                  fat: z.number().min(0).max(1000).optional(),
                  carbs: z.number().min(0).max(1000).optional(),
                  price: z.number().min(0).max(1_000_000).optional(),
                })
                .optional(),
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
  category: z.enum([
    "meat",
    "fish",
    "produce",
    "dairy",
    "grocery",
    "bakery",
    "other",
  ]),
});

const pantryItemSchema = z.object({
  productId: z.string().max(80),
  amount: z.number().min(0).max(1e6),
  expiresAt: z.string().max(40).optional(),
  name: z.string().max(80).optional(),
  unit: z.enum(["g", "ml", "pcs"]).optional(),
  category: z.enum(PANTRY_GROUPS).optional(),
  updatedAt: z.number().optional(),
});

export const sharedStateSchema = z.object({
  pantry: z.array(pantryItemSchema).max(300).optional(),
  pantryDeleted: capped(z.number(), 600).optional(),
  plan: planSchema.nullable(),
  shopping: z.object({
    overrides: capped(
      z.object({
        qty: z.number().min(0).max(1e6).optional(),
        storeId: z.string().max(120).optional(),
        removed: z.boolean().optional(),
        price: z.number().min(0).max(10_000_000).optional(),
      }),
      600,
    ),
    checked: capped(z.boolean(), 600),
    checkedAt: capped(z.number(), 600).optional(),
    leftoverAdded: capped(z.number().min(0).max(1e6), 600).optional(),
    leftoverApplied: capped(z.number().min(0).max(1e6), 600).optional(),
    manual: z.array(manualSchema).max(200),
  }),
});

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}
