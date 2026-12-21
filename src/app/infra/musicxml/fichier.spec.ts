import { describe, expect, it } from 'vitest';
import { ErreurPartition } from '../../domaine/partition/musicxml';
import { lireFichier } from './fichier';

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0"><movement-title>Été</movement-title><part id="P1"/></score-partwise>`;

const octets = (texte: string) => new TextEncoder().encode(texte);

async function compresse(brut: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const flux = new CompressionStream('deflate-raw');
  const ecriture = flux.writable.getWriter();
  void ecriture.write(brut);
  void ecriture.close();
  const lecture = flux.readable.getReader();
  const sortie: number[] = [];
  for (;;) {
    const { done, value } = await lecture.read();
    if (done) return new Uint8Array(sortie);
    for (const o of value) sortie.push(o);
  }
}

/** En-tête zip : des entiers de 2 ou 4 octets, posés à leur place. */
function entete(taille: number, champs: [number, 2 | 4, number][]): Uint8Array {
  const vue = new DataView(new ArrayBuffer(taille));
  for (const [place, largeur, valeur] of champs) {
    if (largeur === 2) vue.setUint16(place, valeur, true);
    else vue.setUint32(place, valeur, true);
  }
  return new Uint8Array(vue.buffer);
}

function coller(morceaux: readonly Uint8Array[]): Uint8Array {
  const tout = new Uint8Array(morceaux.reduce((t, m) => t + m.length, 0));
  let place = 0;
  for (const m of morceaux) {
    tout.set(m, place);
    place += m.length;
  }
  return tout;
}

/** Une archive .mxl minimale ; les sommes de contrôle ne sont pas relues. */
async function archive(fichiers: [string, string][], compresser: boolean): Promise<Uint8Array> {
  const locaux: Uint8Array[] = [];
  const centraux: Uint8Array[] = [];
  let decalage = 0;
  for (const [nom, contenu] of fichiers) {
    const brut = octets(contenu);
    const donnees = compresser ? await compresse(brut) : brut;
    const n = octets(nom);
    const methode = compresser ? 8 : 0;
    const local = entete(30, [
      [0, 4, 0x04034b50],
      [8, 2, methode],
      [18, 4, donnees.length],
      [22, 4, brut.length],
      [26, 2, n.length],
    ]);
    const central = entete(46, [
      [0, 4, 0x02014b50],
      [10, 2, methode],
      [20, 4, donnees.length],
      [24, 4, brut.length],
      [28, 2, n.length],
      [42, 4, decalage],
    ]);
    locaux.push(local, n, donnees);
    centraux.push(central, n);
    decalage += 30 + n.length + donnees.length;
  }
  const repertoire = coller(centraux);
  const fin = entete(22, [
    [0, 4, 0x06054b50],
    [10, 2, fichiers.length],
    [12, 4, repertoire.length],
    [16, 4, decalage],
  ]);
  return coller([...locaux, repertoire, fin]);
}

const CONTENEUR =
  '<container><rootfiles><rootfile full-path="b/partie.xml"/></rootfiles></container>';

describe('lireFichier', () => {
  it('lit un MusicXML, DOCTYPE et accents compris', async () => {
    const racine = await lireFichier(octets(XML));
    expect(racine.nom).toBe('score-partwise');
    expect(racine.attributs['version']).toBe('4.0');
    expect(racine.enfants[0]).toMatchObject({ nom: 'movement-title', texte: 'Été' });
  });

  it('lit l’UTF-16 de certains logiciels', async () => {
    const texte = XML.replace('UTF-8', 'UTF-16');
    const donnees = new Uint8Array(
      [...('\uFEFF' + texte)].flatMap((c) => [c.charCodeAt(0) & 0xff, c.charCodeAt(0) >> 8]),
    );
    expect((await lireFichier(donnees)).nom).toBe('score-partwise');
  });

  it.each([true, false])('ouvre un .mxl (compressé : %s)', async (compresser) => {
    const mxl = await archive(
      [
        ['META-INF/container.xml', CONTENEUR],
        ['a.xml', '<autre/>'],
        ['b/partie.xml', XML],
      ],
      compresser,
    );
    expect((await lireFichier(mxl)).nom).toBe('score-partwise');
  });

  it('sans conteneur, prend le premier fichier XML', async () => {
    const mxl = await archive([['x.musicxml', XML]], true);
    expect((await lireFichier(mxl)).nom).toBe('score-partwise');
  });

  it('refuse poliment le reste', async () => {
    const refus = (d: Uint8Array) => expect(lireFichier(d)).rejects.toThrow(ErreurPartition);
    await refus(octets('pas du xml'));
    await refus(octets('%PDF-1.7'));
    await refus(new Uint8Array());
    await refus(await archive([['photo.png', 'x']], false));
    await refus((await archive([['x.xml', XML]], true)).slice(0, 60));
    // Une archive minuscule qui se déplie en 30 Mo.
    await refus(await archive([['x.xml', ' '.repeat(30_000_000)]], true));
  });
});
