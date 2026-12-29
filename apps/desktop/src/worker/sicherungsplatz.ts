/**
 * Der eine Sicherungsplatz des Prozesses.
 *
 * Node führt Dateizugriffe aller Worker auf wenigen gemeinsamen Threads aus
 * (vier als Vorgabe). Ein hängendes Ziel — ein NAS ohne Strom — hält je Lauf
 * einen davon fest. In der Web-Schale hat jeder Browser seinen Worker; vier
 * Einsätze mit hängender Sicherung ließen dann den ganzen Dienst stehen, auch
 * für Eingaben. Deshalb sichert im Prozess immer nur einer. Der Merker ist
 * eine gemeinsam genutzte Zahl: 0 heißt frei, sonst die Nummer des Threads.
 */

export interface Sicherungsplatz {
  /** Belegt den Platz; `false`, wenn ein anderer Worker sichert. */
  belege(): boolean;
  gib(): void;
}

/** Der Speicher, den der Main einmal je Prozess anlegt und jedem Worker mitgibt. */
export function neuerSicherungsspeicher(): SharedArrayBuffer {
  return new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT);
}

export function sicherungsplatz(speicher: SharedArrayBuffer, thread: number): Sicherungsplatz {
  const zelle = new Int32Array(speicher);
  return {
    belege: () => Atomics.compareExchange(zelle, 0, 0, thread) === 0,
    gib: () => {
      Atomics.compareExchange(zelle, 0, thread, 0);
    },
  };
}
