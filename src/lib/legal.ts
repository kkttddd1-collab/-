/** Данные оператора персональных данных и редакция юридических документов (показываются на /privacy и /terms). */

/** Редакция документов: при существенных изменениях меняется, а у людей остаётся запись, с какой редакцией они согласились. */
export const LEGAL_VERSION = "2026-12-10";
export const LEGAL_DATE = "10 декабря 2026 года";

/** Оператор — физическое лицо (самозанятый). Можно переопределить переменными OPERATOR_NAME, OPERATOR_EMAIL, OPERATOR_INN в настройках сайта. */
export function operator() {
  return {
    name: process.env.OPERATOR_NAME?.trim() || "Константинов Евгений Олегович",
    email: process.env.OPERATOR_EMAIL?.trim() || "kkttddd1@gmail.com",
    inn: process.env.OPERATOR_INN?.trim() || "",
  };
}
