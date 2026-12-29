/** Die Summe von Staerken je Rolle — fuer die Sollstaerke eines Zugs aus seinen Teilen. */

import type { Staerke } from "../ereignis.js";

/** Fehlende Staerken zaehlen null; wer sie nicht verschweigen darf, prueft vorher. */
export function summiereStaerken(staerken: readonly (Staerke | undefined)[]): Staerke {
  return staerken.reduce<Staerke>(
    (summe, teil) => ({
      fuehrer: summe.fuehrer + (teil?.fuehrer ?? 0),
      unterfuehrer: summe.unterfuehrer + (teil?.unterfuehrer ?? 0),
      mannschaft: summe.mannschaft + (teil?.mannschaft ?? 0),
    }),
    { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 },
  );
}
