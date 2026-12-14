import * as React from "react";

const subscribe = () => () => {};

/**
 * false на сервере и во время гидратации, true после неё.
 * Значения из localStorage (данные хранилища) до этого момента показывать нельзя:
 * сервер их не знает, и React ругается на несовпадение разметки.
 */
export function useHydrated(): boolean {
  return React.useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
