import { Marque } from '../../ui/composants/dessins/courante';

/** Au-delà, la liste des notes à revoir ne se lit plus. */
const A_REVOIR_MAX = 4;

/** « 9 sur 11 du premier coup. À revoir : la3 ; si3. » */
export function direBilan(total: number, ratees: readonly string[]): string {
  const bilan = `${total - ratees.length} sur ${total} du premier coup.`;
  const notes = [...new Set(ratees)];
  if (notes.length === 0) return bilan;
  const suite = notes.length > A_REVOIR_MAX ? '…' : '.';
  return `${bilan} À revoir : ${notes.slice(0, A_REVOIR_MAX).join(' ; ')}${suite}`;
}

/** Marque des notes déjà passées, par rang d'événement. */
export function marquesDe(
  notes: readonly { place: number }[],
  rang: number,
  ratees: readonly number[],
): Map<number, Marque> {
  return new Map(
    notes.slice(0, rang).map(({ place }, i) => [place, ratees.includes(i) ? 'ratee' : 'jouee']),
  );
}

const compter = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

const lister = (noms: readonly string[]) => {
  const notes = [...new Set(noms)];
  return `${notes.slice(0, A_REVOIR_MAX).join(', ')}${notes.length > A_REVOIR_MAX ? '…' : ''}`;
};

/** « 9 notes sur 11, justes et en rythme. Fausse note : la3. Pas à temps : si3. 1 note en trop. » */
export function direBilanRythme({
  total,
  fausses,
  malPlacees,
  enTrop,
}: {
  total: number;
  fausses: readonly string[];
  malPlacees: readonly string[];
  enTrop: number;
}): string {
  const justes = total - fausses.length - malPlacees.length;
  return [
    `${compter(justes, 'note', 'notes')} sur ${total}, justes et en rythme.`,
    ...(fausses.length > 0
      ? [`${fausses.length > 1 ? 'Fausses notes' : 'Fausse note'} : ${lister(fausses)}.`]
      : []),
    ...(malPlacees.length > 0 ? [`Pas à temps : ${lister(malPlacees)}.`] : []),
    ...(enTrop > 0 ? [`${compter(enTrop, 'note', 'notes')} en trop.`] : []),
  ].join(' ');
}
