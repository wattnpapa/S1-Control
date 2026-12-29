/**
 * Die Herkunft als vergleichbarer Wert.
 *
 * Aus dem Erfassungsbogen kommt „Ortsverband Oldenburg (NI) (OODE)“, von Hand
 * „OV Oldenburg“. Beides ist derselbe Ortsverband, wenn das Verzeichnis des
 * THW unter dem Namen genau einen kennt; bei mehreren gleichen Namen bleibt
 * stehen, was eingetragen ist.
 */

import { leseOrt } from "../schnellanlage/ort.js";

export function alsOrtsverband(name: string): string | undefined {
  return leseOrt(name).ort?.amtlich;
}

/** „OV“, „THW OV“, „Ortsverband“ vor dem Ort. */
export const OV_WORT = /^(?:THW[\s-]+)?(?:OV|Ortsverband)[\s.:]+/iu;
