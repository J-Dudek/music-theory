import { describe, expect, it } from 'vitest';
import { alterationDeLArmure, Armure } from '../../notes/armure';
import { positionSurPortee } from '../../notes/cle';
import { Hauteur, lireNote } from '../../notes/hauteur';
import { chiffrage, decouperEnMesures, Evenement } from '../../rythme/mesure';
import { lireMelodie } from '../lire-melodie/lire-melodie';
import { dechiffrer, gammeEntre, ParamsDechiffrer } from './dechiffrer';

const base: ParamsDechiffrer = {
  cle: 'sol',
  chiffrage: chiffrage(4, 4),
  mesures: 4,
  figures: ['noire', 'blanche', 'deux-croches', 'soupir'],
  armure: 0,
  mode: 'majeur',
  ambitus: { min: lireNote('do3'), max: lireNote('do4') },
  sautMax: 3,
  tempos: [60],
};
const hauteurs = ({ evenements }: { evenements: readonly Evenement[] }): Hauteur[] =>
  evenements.flatMap((e) => (e.type === 'note' ? [e.hauteur] : []));

/** Des milliers de mélodies vérifiées : long quand la machine est chargée. */
const DELAI_MS = 30_000;

describe('gammeEntre', () => {
  it('donne toutes les notes de l’ambitus, altérées par l’armure', () => {
    const notes = gammeEntre(lireNote('la2'), lireNote('la3'), 'sol', 3);
    expect(notes).toHaveLength(8);
    expect(notes.filter((n) => n.alteration === 1).map((n) => n.nom)).toEqual(['do', 'fa', 'sol']);
  });
});

describe('dechiffrer', () => {
  it(
    'compose une mélodie chantable qui finit sur la tonique, sur 1 000 graines',
    () => {
      const cas: { armure: Armure; mode: 'majeur' | 'mineur'; tonique: string }[] = [
        { armure: 0, mode: 'majeur', tonique: 'do' },
        { armure: 0, mode: 'mineur', tonique: 'la' },
        { armure: -2, mode: 'majeur', tonique: 'si' },
        { armure: 1, mode: 'mineur', tonique: 'mi' },
      ];
      for (const { armure, mode, tonique } of cas) {
        const p = { ...base, armure, mode };
        const differentes = new Set<string>();
        for (let graine = 0; graine < 1000; graine++) {
          const q = dechiffrer.generer(p, graine);
          expect(decouperEnMesures(q.evenements, q.chiffrage)).toMatchObject({ ok: true });
          const notes = hauteurs(q);
          const positions = notes.map((n) => positionSurPortee(n, 'sol'));
          expect(notes.at(-1)?.nom).toBe(tonique);
          for (const n of notes) {
            expect(n.alteration).toBe(alterationDeLArmure(n.nom, armure));
            expect(n.midi).toBeGreaterThanOrEqual(p.ambitus.min.midi);
            expect(n.midi).toBeLessThanOrEqual(p.ambitus.max.midi);
          }
          const ecarts = positions.slice(1).map((x, i) => Math.abs(x - (positions[i] ?? 0)));
          for (const e of ecarts) expect(e).toBeLessThanOrEqual(3);
          // La dernière note s'atteint par une voisine : la phrase se pose.
          expect(ecarts.at(-1)).toBeLessThanOrEqual(1);
          // Jamais deux grands sauts de suite, ni trois fois la même note.
          ecarts.slice(1).forEach((e, i) => {
            expect(e > 2 && (ecarts[i] ?? 0) > 2).toBe(false);
            expect(e === 0 && ecarts[i] === 0).toBe(false);
          });
          differentes.add(notes.map((n) => n.midi).join());
        }
        expect(differentes.size).toBeGreaterThan(900);
      }
    },
    DELAI_MS,
  );

  it('va à 6/8 aussi, et se rejoue à l’identique avec la même graine', () => {
    const p: ParamsDechiffrer = {
      ...base,
      chiffrage: chiffrage(6, 8),
      figures: ['noire-pointee', 'trois-croches', 'noire-croche'],
    };
    expect(dechiffrer.generer(p, 7)).toEqual(dechiffrer.generer(p, 7));
  });

  it('refuse un ambitus sans tonique, ou une seule mesure', () => {
    const ambitus = { min: lireNote('ré3'), max: lireNote('la3') };
    expect(() => dechiffrer.generer({ ...base, ambitus }, 1)).toThrow(RangeError);
    expect(() => dechiffrer.generer({ ...base, mesures: 1 }, 1)).toThrow(RangeError);
  });

  it('se corrige comme une mélodie, avec la lecture à vue en plus', () => {
    const q = dechiffrer.generer(base, 3);
    const frappes = q.attendusMs.map((ms, i) => ({ ms, nom: q.attaquees[i]?.nom ?? 'do' }));
    const juste = lireMelodie.corriger(q, { frappes, compensationMs: 0, toleranceMs: 90 });
    expect(juste.score).toBe(1);
    expect(juste.competences.at(-1)).toEqual({ id: 'lecture:vue', reussi: true });
    const muet = lireMelodie.corriger(q, { frappes: [], compensationMs: 0, toleranceMs: 90 });
    expect(muet.competences.at(-1)).toEqual({ id: 'lecture:vue', reussi: false });
  });
});
