/**
 * Зазор между нижним краем области, к которой привязан `position: fixed`, и тем, что реально видно.
 * На iPhone в приложении с домашнего экрана `fixed bottom-0` иногда оказывается ниже видимой области
 * (высота окна устаревшая после запуска или возврата из фона), и нижняя панель с кнопками обрезается.
 * probeHeight — высота скрытого fixed-элемента с inset:0; vvHeight и vvOffsetTop — из window.visualViewport.
 */
export function fixedGap(probeHeight: number, vvHeight: number | null | undefined, vvOffsetTop = 0): number {
  if (vvHeight == null || !Number.isFinite(vvHeight) || !Number.isFinite(probeHeight)) return 0;
  // при оттягивании страницы за край (iOS rubber-band) offsetTop бывает отрицательным: это не зазор
  const top = Number.isFinite(vvOffsetTop) && vvOffsetTop > 0 ? vvOffsetTop : 0;
  const gap = probeHeight - (vvHeight + top);
  // клавиатура и прочие ситуации, где видимая область заметно меньше, не наша забота: берём только разумный зазор
  return gap > 0.5 && gap < 200 ? Math.round(gap) : 0;
}

/** Страница оттянута за верхний или нижний край (резинка iOS): пока так, зазор не пересчитываем. */
export function isOverscrolled(scrollY: number, innerHeight: number, scrollHeight: number): boolean {
  if (![scrollY, innerHeight, scrollHeight].every(Number.isFinite)) return false;
  return scrollY < 0 || scrollY > Math.max(0, scrollHeight - innerHeight) + 1;
}
