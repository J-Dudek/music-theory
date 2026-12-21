import { ErreurPartition, Noeud } from '../../domaine/partition/musicxml';

/** Une partition de fanfare pèse 100 Ko ; au-delà, ce n'est pas une partition, ou un piège. */
export const TAILLE_MAX = 20_000_000;

const REFUS = 'Ce fichier n’est pas une partition MusicXML (.musicxml, .xml ou .mxl).';
const ENTREE_LOCALE = 0x04034b50;
const ENTREE_CENTRALE = 0x02014b50;
const FIN_REPERTOIRE = 0x06054b50;
const TAILLE_FIN = 22;

/** Lit un MusicXML, compressé ou non, sans rien envoyer hors de l'appareil. */
export async function lireFichier(octets: Uint8Array): Promise<Noeud> {
  if (octets.length > TAILLE_MAX) throw new ErreurPartition('Ce fichier est trop lourd.');
  const archive = octets[0] === 0x50 && octets[1] === 0x4b;
  return lireXml(decoder(archive ? await partitionDeLArchive(octets) : octets));
}

function decoder(octets: Uint8Array): string {
  const encodage =
    octets[0] === 0xff && octets[1] === 0xfe
      ? 'utf-16le'
      : octets[0] === 0xfe && octets[1] === 0xff
        ? 'utf-16be'
        : 'utf-8';
  return new TextDecoder(encodage).decode(octets);
}

function lireXml(texte: string): Noeud {
  const document = new DOMParser().parseFromString(texte, 'application/xml');
  const racine = document.documentElement;
  if (!racine || document.querySelector('parsererror')) throw new ErreurPartition(REFUS);
  return noeudDe(racine);
}

function noeudDe(element: Element): Noeud {
  const enfants = [...element.children].map(noeudDe);
  return {
    nom: element.localName,
    attributs: Object.fromEntries([...element.attributes].map((a) => [a.name, a.value])),
    texte: enfants.length === 0 ? (element.textContent ?? '') : '',
    enfants,
  };
}

interface Entree {
  nom: string;
  methode: number;
  taille: number;
  decalage: number;
}

/** Un .mxl est une archive zip : son conteneur dit quel fichier est la partition. */
async function partitionDeLArchive(octets: Uint8Array): Promise<Uint8Array> {
  try {
    const entrees = lireRepertoire(octets);
    const conteneur = entrees.find((e) => e.nom === 'META-INF/container.xml');
    let chemin: string | undefined;
    if (conteneur) {
      const racine = lireXml(decoder(await extraire(octets, conteneur)));
      chemin = racine.enfants.find((e) => e.nom === 'rootfiles')?.enfants[0]?.attributs[
        'full-path'
      ];
    }
    const partition =
      entrees.find((e) => e.nom === chemin) ??
      entrees.find((e) => /\.(musicxml|xml)$/i.test(e.nom) && !e.nom.startsWith('META-INF/'));
    if (!partition) throw new ErreurPartition(REFUS);
    return await extraire(octets, partition);
  } catch (erreur) {
    // Archive tronquée ou abîmée : lecture hors limites ou décompression impossible.
    throw erreur instanceof ErreurPartition ? erreur : new ErreurPartition(REFUS);
  }
}

function lireRepertoire(octets: Uint8Array): Entree[] {
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  let fin = octets.length - TAILLE_FIN;
  while (fin >= 0 && vue.getUint32(fin, true) !== FIN_REPERTOIRE) fin--;
  if (fin < 0) throw new ErreurPartition(REFUS);
  const entrees: Entree[] = [];
  let ici = vue.getUint32(fin + 16, true);
  for (let i = 0; i < vue.getUint16(fin + 10, true); i++) {
    if (vue.getUint32(ici, true) !== ENTREE_CENTRALE) throw new ErreurPartition(REFUS);
    const longueurNom = vue.getUint16(ici + 28, true);
    entrees.push({
      nom: new TextDecoder().decode(octets.subarray(ici + 46, ici + 46 + longueurNom)),
      methode: vue.getUint16(ici + 10, true),
      taille: vue.getUint32(ici + 20, true),
      decalage: vue.getUint32(ici + 42, true),
    });
    ici += 46 + longueurNom + vue.getUint16(ici + 30, true) + vue.getUint16(ici + 32, true);
  }
  return entrees;
}

async function extraire(octets: Uint8Array, entree: Entree): Promise<Uint8Array> {
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  const { decalage, taille, methode } = entree;
  if (vue.getUint32(decalage, true) !== ENTREE_LOCALE) throw new ErreurPartition(REFUS);
  const debut =
    decalage + 30 + vue.getUint16(decalage + 26, true) + vue.getUint16(decalage + 28, true);
  const donnees = octets.slice(debut, debut + taille);
  if (methode === 0) return donnees;
  if (methode !== 8) throw new ErreurPartition(REFUS);
  return decompresser(donnees);
}

/** S'arrête dès que la limite est dépassée, sans attendre d'avoir tout déplié. */
async function decompresser(donnees: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const flux = new DecompressionStream('deflate-raw');
  const ecriture = flux.writable.getWriter();
  // L'erreur remonte par la lecture ; ici, on évite seulement un rejet non traité.
  ecriture.write(donnees).catch(() => undefined);
  ecriture.close().catch(() => undefined);
  const lecture = flux.readable.getReader();
  const morceaux: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lecture.read();
    if (done) break;
    total += value.length;
    if (total > TAILLE_MAX) {
      lecture.cancel().catch(() => undefined);
      throw new ErreurPartition('Ce fichier est trop lourd.');
    }
    morceaux.push(value);
  }
  const resultat = new Uint8Array(total);
  let place = 0;
  for (const morceau of morceaux) {
    resultat.set(morceau, place);
    place += morceau.length;
  }
  return resultat;
}
