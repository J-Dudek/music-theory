import Dexie, { Table } from 'dexie';
import type { ObjectifHebdo } from '../../domaine/progression/serie';
import type { SeanceEnregistree } from '../../domaine/seance/journal';
import type { Ambiance, ModeCouleur } from '../../ui/ambiances/ambiance';

export type Instrument = 'aucun' | 'trompette-sib';
/** Le réglage n'agit que sur le son, jamais sur le nom attendu. */
export type Entendre = 'piano' | 'instrument';

/** Ce qui motive : rappelé sur la page des progrès, sans effet sur le parcours. */
export type But = 'aucun' | 'fanfare' | 'enfant' | 'instrument';

export interface Profil {
  id: string;
  ambiance: Ambiance;
  mode: ModeCouleur;
  grandConfort: boolean;
  objectif: ObjectifHebdo;
  but: But;
  instrument: Instrument;
  entendre: Entendre;
  creeLe: number;
}

export interface SeanceStockee extends SeanceEnregistree {
  profilId: string;
}

export class BaseSolfa extends Dexie {
  profils!: Table<Profil, string>;
  seances!: Table<SeanceStockee, string>;

  constructor() {
    super('solfa');
    this.version(1).stores({ profils: 'id', seances: 'id, profilId, debutMs' });
  }
}
