import { describe, expect, it } from "vitest";
import { dayTitle, groupVisitsByDay, isNewVisit, lastSeenLabel, shouldTouch } from "@/domain/visits";

const MIN = 60_000;
const at = (iso: string) => new Date(iso);

describe("shouldTouch / isNewVisit", () => {
  const now = Date.parse("2026-12-08T10:00:00Z");
  it("без прошлой отметки — и обновить, и новый заход", () => {
    expect(shouldTouch(null, now)).toBe(true);
    expect(isNewVisit(null, now)).toBe(true);
    expect(shouldTouch(undefined, now)).toBe(true);
  });
  it("обновляем не чаще раза в 5 минут", () => {
    expect(shouldTouch(new Date(now - 4 * MIN - 59_000), now)).toBe(false);
    expect(shouldTouch(new Date(now - 5 * MIN - 1000), now)).toBe(true);
  });
  it("новый заход — пауза больше 30 минут", () => {
    expect(isNewVisit(new Date(now - 29 * MIN - 59_000), now)).toBe(false);
    expect(isNewVisit(new Date(now - 30 * MIN - 1000), now)).toBe(true);
  });
});

describe("groupVisitsByDay", () => {
  const v = (iso: string, email = "a@x.ru") => ({ at: iso, email, name: null });
  it("делит по московским суткам: 23:59 и 00:01 по Москве — разные дни", () => {
    // 20:59Z = 23:59 МСК 7 дек; 21:01Z = 00:01 МСК 8 дек
    const days = groupVisitsByDay([v("2026-12-07T20:59:00Z", "a@x.ru"), v("2026-12-07T21:01:00Z", "b@x.ru")]);
    expect(days.map((d) => d.day)).toEqual(["2026-12-08", "2026-12-07"]);
    expect(days[0].visits[0].email).toBe("b@x.ru");
  });
  it("дни и заходы внутри дня идут от новых к старым, считает людей", () => {
    const days = groupVisitsByDay([v("2026-12-08T05:00:00Z", "a@x.ru"), v("2026-12-08T09:00:00Z", "b@x.ru"), v("2026-12-08T12:00:00Z", "a@x.ru")]);
    expect(days).toHaveLength(1);
    expect(days[0].visits.map((x) => x.at)).toEqual(["2026-12-08T12:00:00Z", "2026-12-08T09:00:00Z", "2026-12-08T05:00:00Z"]);
    expect(days[0].people).toBe(2);
  });
  it("схлопывает заходы одного человека ближе 30 минут (гонка двух устройств)", () => {
    const days = groupVisitsByDay([v("2026-12-08T10:00:00Z"), v("2026-12-08T10:00:02Z"), v("2026-12-08T10:20:00Z"), v("2026-12-08T11:30:00Z")]);
    expect(days[0].visits.map((x) => x.at)).toEqual(["2026-12-08T11:30:00Z", "2026-12-08T10:20:00Z"]);
  });
  it("пустой журнал — пустой список", () => {
    expect(groupVisitsByDay([])).toEqual([]);
  });
});

describe("lastSeenLabel / dayTitle", () => {
  const now = Date.parse("2026-12-08T12:00:00Z"); // 15:00 МСК
  it("нет данных", () => {
    expect(lastSeenLabel(null, now)).toBe("нет данных");
  });
  it("сегодня и вчера — по Москве", () => {
    expect(lastSeenLabel(at("2026-12-08T11:05:00Z"), now)).toBe("сегодня, 14:05");
    expect(lastSeenLabel(at("2026-12-07T20:59:00Z"), now)).toBe("вчера, 23:59");
    expect(lastSeenLabel("2026-12-07T21:01:00Z", now)).toBe("сегодня, 00:01");
  });
  it("старше — дата", () => {
    const s = lastSeenLabel(at("2026-12-05T06:12:00Z"), now);
    expect(s).toMatch(/^5 дек/);
    expect(s).toMatch(/09:12$/);
  });
  it("заголовок дня", () => {
    expect(dayTitle("2026-12-08", now)).toBe("Сегодня");
    expect(dayTitle("2026-12-07", now)).toBe("Вчера");
    expect(dayTitle("2026-12-05", now)).toMatch(/5 декабря/);
  });
});
