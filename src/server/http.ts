import "server-only";
import { NextResponse } from "next/server";
import type { ZodError } from "zod";

export function jsonError(status: number, message: string, details?: unknown) {
  return NextResponse.json({ error: message, details }, { status });
}

export function zodError(e: ZodError) {
  return jsonError(
    400,
    "Проверьте введённые данные",
    e.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
  );
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}
