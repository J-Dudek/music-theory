import { BilanFrappes } from '../../domaine/exercices/frappes';

/** En dessous, l'avance ou le retard ne s'entend pas : inutile d'en parler ⚙️ */
const DECALAGE_A_DIRE_MS = 60;

/** « 13 frappes justes sur 16. 2 à côté, 1 oubliée. Tu frappes un peu avant le clic. » */
export function direFrappes({ jugement, aCote, enTrop, decalageMs }: BilanFrappes): string {
  const { reussies, notes, oubliees } = jugement;
  const manquees = oubliees - aCote;
  const fautes = [
    ...(aCote > 0 ? [`${aCote} à côté`] : []),
    ...(manquees > 0 ? [`${manquees} oubliée${manquees > 1 ? 's' : ''}`] : []),
    ...(enTrop > 0 ? [`${enTrop} en trop`] : []),
  ];
  const s = reussies > 1 ? 's' : '';
  return [
    `${reussies} frappe${s} juste${s} sur ${notes.length}.`,
    ...(fautes.length > 0 ? [`${fautes.join(', ')}.`] : []),
    ...(Math.abs(decalageMs) >= DECALAGE_A_DIRE_MS
      ? [`Tu frappes un peu ${decalageMs < 0 ? 'avant' : 'après'} le clic.`]
      : []),
  ].join(' ');
}
