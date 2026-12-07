import { toast } from "sonner";

/** Отправляет текст через системное меню «Поделиться» (телефон) или копирует в буфер обмена (компьютер). */
export async function shareText(title: string, text: string): Promise<void> {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      await navigator.share({ title, text });
      return;
    }
  } catch (e) {
    // Пользователь закрыл меню «Поделиться» — это не ошибка.
    if ((e as Error).name === "AbortError") return;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Скопировано, можно вставить в сообщение");
  } catch {
    toast.error("Не удалось скопировать");
  }
}
