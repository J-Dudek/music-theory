import { mediane } from '../rythme/statistiques';

export interface Essai {
  reussi: boolean;
  tempsMs?: number;
}

const ESSAIS_RETENUS = 20; // ⚙️
const RAPIDE_MS = 1500; // ⚙️
const LENT_MS = 5000; // ⚙️
const POIDS_EXACTITUDE = 0.7; // ⚙️
const BONUS_OUBLI_PAR_JOUR = 0.05; // ⚙️
const BONUS_OUBLI_MAX = 0.5; // ⚙️
export const SEUIL_MAITRISE = 0.8; // ⚙️

/** Essais du plus ancien au plus récent ; le k-ième des retenus pèse k. */
export function exactitudeRecente(essais: readonly Essai[]): number {
  const recents = essais.slice(-ESSAIS_RETENUS);
  if (recents.length === 0) return 0;
  const poidsTotal = (recents.length * (recents.length + 1)) / 2;
  return recents.reduce((total, essai, i) => total + (essai.reussi ? i + 1 : 0), 0) / poidsTotal;
}

export function rapidite(tempsMs: number): number {
  return Math.min(1, Math.max(0, (LENT_MS - tempsMs) / (LENT_MS - RAPIDE_MS)));
}

export function maitrise(essais: readonly Essai[], { avecTemps }: { avecTemps: boolean }): number {
  const exactitude = exactitudeRecente(essais);
  const recents = essais.slice(-ESSAIS_RETENUS);
  if (!avecTemps || recents.every((essai) => essai.tempsMs === undefined)) return exactitude;
  const temps = recents.flatMap((essai) =>
    essai.reussi && essai.tempsMs !== undefined ? [essai.tempsMs] : [],
  );
  const vitesse = temps.length === 0 ? 0 : rapidite(mediane(temps));
  return POIDS_EXACTITUDE * exactitude + (1 - POIDS_EXACTITUDE) * vitesse;
}

export function poidsTirage(m: number, joursDepuisDerniereVue: number): number {
  if (m < 0 || m > 1) throw new RangeError('La maîtrise est comprise entre 0 et 1.');
  if (joursDepuisDerniereVue < 0) throw new RangeError('Le nombre de jours est positif.');
  return 0.1 + (1 - m) + Math.min(BONUS_OUBLI_PAR_JOUR * joursDepuisDerniereVue, BONUS_OUBLI_MAX);
}

export function estMaitrisee(m: number): boolean {
  return m >= SEUIL_MAITRISE;
}
