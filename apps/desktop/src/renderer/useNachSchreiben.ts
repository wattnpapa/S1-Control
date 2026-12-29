/** Nach einem bestätigten Bedienschritt: Maske zu, Auswahl auf, Tabelle und Baum neu holen. */

import { useCallback } from "react";

import { useLaden } from "./laden.js";

export function useNachSchreiben(aufSchliessen: () => void, aufGeschrieben?: () => void): () => Promise<void> {
  const holeTabelle = useLaden((zustand) => zustand.holeTabelle);
  const holeBaum = useLaden((zustand) => zustand.holeBaum);
  return useCallback(async () => {
    aufSchliessen();
    aufGeschrieben?.();
    await holeTabelle();
    await holeBaum();
  }, [aufSchliessen, aufGeschrieben, holeTabelle, holeBaum]);
}
