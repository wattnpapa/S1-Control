/**
 * Das Fenster, in dem ein Auslöser läuft: Ein zweiter (Doppelklick, Enter und
 * danach Blur) wird ignoriert, bis das Schreiben der Zelle beantwortet ist.
 */

import { useCallback, useEffect, useRef, useState } from "react";

export interface Einmalig {
  readonly laeuft: boolean;
  readonly fertig: (eingabe: string) => void;
}

export function useEinmalig(aufFertig: (eingabe: string) => void | Promise<void>): Einmalig {
  const sofort = useRef(false);
  const lebt = useRef(true);
  const [laeuft, setzeLaeuft] = useState(false);
  useEffect(() => {
    lebt.current = true;
    return () => {
      lebt.current = false;
    };
  }, []);
  const fertig = useCallback(
    (eingabe: string): void => {
      if (sofort.current) return;
      const folge = aufFertig(eingabe);
      if (!(folge instanceof Promise)) return;
      sofort.current = true;
      setzeLaeuft(true);
      void folge.finally(() => {
        sofort.current = false;
        if (lebt.current) setzeLaeuft(false);
      });
    },
    [aufFertig],
  );
  return { laeuft, fertig };
}
