import Dexie, { Table } from 'dexie';
import type { ObjectifHebdo } from '../../domaine/progression/serie';
import type { SeanceEnregistree } from '../../domaine/seance/journal';
import type { Ambiance, ModeCouleur } from '../../ui/ambiances/ambiance';

export interface Profil {
  id: string;
  ambiance: Ambiance;
  mode: ModeCouleur;
  grandConfort: boolean;
  objectif: ObjectifHebdo;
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
