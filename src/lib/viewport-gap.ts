/**
 * Зазор между нижним краем области, к которой привязан `position: fixed`, и тем, что реально видно.
 * На iPhone в приложении с домашнего экрана `fixed bottom-0` иногда оказывается ниже видимой области
 * (высота окна устаревшая после запуска или возврата из фона), и нижняя панель с кнопками обрезается.
 * probeHeight — высота скрытого fixed-элемента с inset:0; vvHeight и vvOffsetTop — из window.visualViewport.
 */
export function fixedGap(probeHeight: number, vvHeight: number | null | undefined, vvOffsetTop = 0): number {
  if (vvHeight == null || !Number.isFinite(vvHeight) || !Number.isFinite(probeHeight)) return 0;
  const gap = probeHeight - (vvHeight + (Number.isFinite(vvOffsetTop) ? vvOffsetTop : 0));
  // клавиатура и прочие ситуации, где видимая область заметно меньше, не наша забота: берём только разумный зазор
  return gap > 0.5 && gap < 200 ? Math.round(gap) : 0;
}
