// Prépare public/sons/ à partir de VSCO 2 Community Edition (CC0), à relancer si le choix change :
//   git clone https://github.com/sgossner/VSCO-2-CE.git
//   node scripts/sons.mjs <dossier VSCO-2-CE> <chemin de ffmpeg>
// Affiche la table à recopier dans src/app/infra/audio/echantillons.ts.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { PitchDetector } from 'pitchy';

const [source, ffmpeg = 'ffmpeg'] = process.argv.slice(2);
if (!source) throw new Error('Usage : node scripts/sons.mjs <VSCO-2-CE> [ffmpeg]');
const sortie = join(import.meta.dirname, '..', 'public', 'sons');
mkdirSync(sortie, { recursive: true });

const HZ = 44_100;
const piano = (n) => `Keys/Upright Piano/Player_dyn2_rr1_0${n}.wav`;
const trompette = (n) => `Brass/Trumpet/sus/Sum_SHTrumpet_sus_${n}_v3_rr1.wav`;
const trombone = (n) => `Brass/Tenor Trombone/sus/tenortbn_sus_${n}_v3_1.wav`;
const PIANO = [10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32].map(piano);
// Le trombone prend le relais sous la trompette.
const CUIVRES = [
  ...['F1', 'A#1', 'D2', 'F2'].map(trombone),
  ...['A2', 'C3', 'D#3', 'G3', 'A#3', 'D4', 'F4', 'A4', 'C5'].map(trompette),
];

const AVANCE_S = 0.005;
const PIANO_S = 3;
const BOUCLE_DEBUT_S = 0.9;
const BOUCLE_FIN_S = 2.4;
const FONDU_S = 0.12;
// La matière copiée est après la couture : on boucle un peu plus loin, à l'abri d'un décalage.
const MARGE_S = 0.03;
const NIVEAU_DB = -20;
const CRETE_MAX = 0.9;

function lire(fichier) {
  const brut = execFileSync(
    ffmpeg,
    ['-v', 'error', '-i', fichier, '-ac', '1', '-ar', `${HZ}`, '-f', 'f32le', '-'],
    { maxBuffer: 1 << 28 },
  );
  return new Float32Array(brut.buffer.slice(brut.byteOffset, brut.byteOffset + brut.length));
}

function ecrire(nom, x) {
  execFileSync(
    ffmpeg,
    // prettier-ignore
    ['-v', 'error', '-y', '-f', 'f32le', '-ar', `${HZ}`, '-ac', '1', '-i', '-',
      '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', '3', join(sortie, nom)],
    { input: Buffer.from(x.buffer, x.byteOffset, x.byteLength) },
  );
}

const crete = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

function aNiveau(x, de, a) {
  let somme = 0;
  for (let i = de; i < a; i++) somme += x[i] ** 2;
  const gain = 10 ** (NIVEAU_DB / 20) / Math.sqrt(somme / (a - de));
  const borne = Math.min(gain, CRETE_MAX / crete(x));
  return x.map((v) => v * borne);
}

/** Hauteur réelle en MIDI : la lecture corrige l'écart de justesse de l'échantillon. */
function midiDe(x) {
  const n = 8192;
  const detecteur = PitchDetector.forFloat32Array(n);
  const lues = [];
  for (let i = Math.round(0.3 * HZ); i + n < Math.min(x.length, 2 * HZ); i += n / 2) {
    const [hz, clarte] = detecteur.findPitch(x.subarray(i, i + n), HZ);
    if (clarte > 0.9) lues.push(69 + 12 * Math.log2(hz / 440));
  }
  return lues.sort((a, b) => a - b)[lues.length >> 1];
}

/** Fin de boucle où l'onde ressemble le plus à celle du début, puis fondu pour effacer la couture. */
function boucler(x) {
  const debut = Math.round(BOUCLE_DEBUT_S * HZ);
  const vise = Math.round(BOUCLE_FIN_S * HZ);
  const fenetre = 2048;
  let fin = vise;
  let meilleur = -Infinity;
  for (let f = vise - 3000; f <= vise + 3000; f++) {
    let produit = 0;
    let energie = 0;
    for (let i = -fenetre; i < fenetre; i += 2) {
      produit += x[debut + i] * x[f + i];
      energie += x[f + i] ** 2;
    }
    const score = produit / Math.sqrt(energie);
    if (score > meilleur) [meilleur, fin] = [score, f];
  }
  const fondu = Math.round(FONDU_S * HZ);
  const y = x.slice(0, fin + fondu);
  for (let i = 0; i < fondu; i++) {
    const part = i / fondu;
    y[fin - fondu + i] = x[fin - fondu + i] * (1 - part) + x[debut - fondu + i] * part;
    y[fin + i] = x[debut + i];
  }
  return { y, debut: debut / HZ + MARGE_S, fin: fin / HZ + MARGE_S };
}

for (const [timbre, fichiers] of [
  ['piano', PIANO],
  ['trompette', CUIVRES],
]) {
  for (const fichier of fichiers) {
    const brut = lire(join(source, fichier));
    const seuil = crete(brut.subarray(0, PIANO_S * HZ)) * 0.05;
    const attaque = brut.findIndex((v) => Math.abs(v) > seuil);
    let x = brut.slice(Math.max(0, attaque - Math.round(AVANCE_S * HZ)));
    const midi = midiDe(x);
    const nom = `${timbre}-${Math.round(midi)}.mp3`;
    let boucle = '';
    if (timbre === 'piano') {
      x = aNiveau(x.slice(0, PIANO_S * HZ), 0, HZ / 2);
      const fondu = HZ / 2;
      for (let i = 0; i < fondu; i++) x[x.length - 1 - i] *= i / fondu;
    } else {
      const { y, debut, fin } = boucler(x);
      x = aNiveau(y, Math.round(debut * HZ), Math.round(fin * HZ));
      boucle = `, boucle: [${debut.toFixed(6)}, ${fin.toFixed(6)}]`;
    }
    ecrire(nom, x);
    console.log(`{ fichier: '${nom}', midi: ${midi.toFixed(2)}${boucle} },`);
  }
}
