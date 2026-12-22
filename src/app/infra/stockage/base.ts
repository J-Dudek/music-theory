import Dexie, { Table } from 'dexie';
import type { Exigence } from '../../domaine/exercices/jouer-note/jouer-note';
import type { IdInstrument } from '../../domaine/instruments/instruments';
import type { ObjectifHebdo } from '../../domaine/progression/serie';
import type { SeanceEnCours } from '../../domaine/seance/deroulement';
import type { SeanceEnregistree } from '../../domaine/seance/journal';
import type { Passage } from '../../domaine/partition/musicxml';
import type { Ambiance, ModeCouleur } from '../../ui/ambiances/ambiance';

export type Instrument = 'aucun' | IdInstrument;
/** Le réglage n'agit que sur le son, jamais sur le nom attendu. */
export type Entendre = 'piano' | 'instrument';

/** Ce qui motive : rappelé sur la page des progrès, sans effet sur le parcours. */
export type But = 'aucun' | 'fanfare' | 'enfant' | 'instrument';

export interface Profil {
  id: string;
  /** Prénom ou surnom, seulement pour s'y retrouver sur l'appareil. */
  pseudo: string;
  ambiance: Ambiance;
  mode: ModeCouleur;
  grandConfort: boolean;
  objectif: ObjectifHebdo;
  but: But;
  instrument: Instrument;
  entendre: Entendre;
  /** Justesse demandée quand on joue au micro. */
  justesse: Exigence;
  /** Après une bonne réponse, la question suivante arrive seule. */
  enchainer: boolean;
  vibrations: boolean;
  creeLe: number;
  /** Dernière modification (ms) : entre deux appareils, la plus récente l'emporte. */
  modifieLe: number;
  /** Profil d'enfant envoyé sur le compte de l'adulte, s'il l'a choisi ; toujours faux sinon. */
  synchronise: boolean;
}

export interface SeanceStockee extends SeanceEnregistree {
  profilId: string;
}

/** Une seule par profil. Propre à l'appareil : ni synchronisée ni sauvegardée. */
export interface SeanceEnCoursStockee extends SeanceEnCours {
  profilId: string;
}

/** Partition importée : elle reste sur l'appareil, jamais synchronisée. */
export interface MorceauStocke {
  id: string;
  profilId: string;
  titre: string;
  partie: string;
  ajouteLe: number;
  passages: Passage[];
  /** Mesures que l'app n'a pas su lire. */
  ecartees: number[];
}

/** Valeurs propres à la synchro (curseur du serveur), rangées par clé. */
export interface EtatSynchroStocke {
  cle: string;
  valeur: string | null;
}

export class BaseSolfa extends Dexie {
  profils!: Table<Profil, string>;
  seances!: Table<SeanceStockee, string>;
  /** Séances que le serveur a déjà : elles ne repartent pas. */
  envoyees!: Table<{ id: string }, string>;
  etatSynchro!: Table<EtatSynchroStocke, string>;
  morceaux!: Table<MorceauStocke, string>;
  enCours!: Table<SeanceEnCoursStockee, string>;

  constructor() {
    super('solfa');
    this.version(1).stores({ profils: 'id', seances: 'id, profilId, debutMs' });
    this.version(2).stores({ envoyees: 'id', etatSynchro: 'cle' });
    this.version(3).stores({ morceaux: 'id, profilId' });
    this.version(4).stores({ enCours: 'profilId' });
  }
}
