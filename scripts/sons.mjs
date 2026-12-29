// Prépare public/sons/ à partir de VSCO 2 Community Edition et de Weresax (CC0), à relancer si le
// choix change :
//   git clone https://github.com/sgossner/VSCO-2-CE.git
//   git clone https://github.com/sfzinstruments/karoryfer.weresax.git VSCO-2-CE/weresax
//   node scripts/sons.mjs <dossier VSCO-2-CE> <chemin de ffmpeg> [famille…]
// Affiche la table à recopier dans src/app/infra/audio/echantillons.ts.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { PitchDetector } from 'pitchy';

const [source, ffmpeg = 'ffmpeg', ...choisies] = process.argv.slice(2);
if (!source) throw new Error('Usage : node scripts/sons.mjs <VSCO-2-CE> [ffmpeg] [famille…]');
const sortie = join(import.meta.dirname, '..', 'public', 'sons');
mkdirSync(sortie, { recursive: true });

const HZ = 44_100;
const piano = (n) => `Keys/Upright Piano/Player_dyn2_rr1_0${n}.wav`;
const trompette = (n) => `Brass/Trumpet/sus/Sum_SHTrumpet_sus_${n}_v3_rr1.wav`;
const trombone = (n) => `Brass/Tenor Trombone/sus/tenortbn_sus_${n}_v3_1.wav`;
const tromboneAigu = (n) => `Brass/OldTrombone/Sustain/Trombone_Sustain_${n}_v3_1.wav`;
const basson = (n) => `Woodwinds/Bassoon/sus/PSBassoon_${n}_v2_1.wav`;
const clarinette = (n) => `Woodwinds/Clarinet/susLong/DCClar_susLong_${n}_rr1_sum.wav`;
const flute = (n) => `Woodwinds/Flute/susvib/LDFlute_susvib_${n}_v1_1.wav`;
const hautbois = (n) => `Woodwinds/Oboe/Sus/Oboe_Sus_${n}_Main.wav`;
const violon = (n) => `Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_${n}_f.wav`;
const violoncelle = (n) => `Strings/Cello Section/susvib/susvib_${n}_v3_1.wav`;
const saxophone = (n) => `weresax/Samples/alto/${n}_f_rr1_dnm.wav`;
const PIANO = [10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32].map(piano);
// Le trombone prend le relais sous la trompette.
const CUIVRES = [
  ...['F1', 'A#1', 'D2', 'F2'].map(trombone),
  ...['A2', 'C3', 'D#3', 'G3', 'A#3', 'D4', 'F4', 'A4', 'C5'].map(trompette),
];

/** Les prises dont l'attaque est nette ; les graves d'un instrument aigu viennent d'un autre. */
const FAMILLES = {
  piano: PIANO,
  trompette: CUIVRES,
  trombone: [tromboneAigu('A2'), ...['C3', 'D#3', 'F3'].map(trombone)],
  basson: ['F1', 'A1', 'C2'].map(basson),
  clarinette: [
    ...['F2_v2', 'A#2_v2', 'D3_v2', 'F3_v2'],
    ...['A#3_v2', 'D4_v2', 'F4_v3', 'A#4_v2', 'D5_v2'],
  ].map(clarinette),
  flute: ['C3', 'E3', 'A3', 'C4', 'E4', 'A4', 'C5'].map(flute),
  // F4_v1 : plus fort, le deuxième harmonique couvre la note, qui s'entend une octave trop haut.
  hautbois: ['A#2_v1', 'D3_v3', 'F3_v3', 'A#3_v3', 'D4_v3', 'F4_v1', 'A#4_v3', 'D5_v3'].map(
    hautbois,
  ),
  saxophone: ['d2', 'gb2', 'bb2', 'd3', 'gb3', 'bb3', 'd4', 'f4', 'ab4'].map(saxophone),
  violoncelle: ['E1', 'G1', 'B1', 'D2'].map(violoncelle),
  violon: ['G3', 'C4', 'E4', 'G4', 'A4', 'C5', 'E5', 'G5', 'C6'].map(violon),
};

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

for (const [timbre, fichiers] of Object.entries(FAMILLES)) {
  if (choisies.length > 0 && !choisies.includes(timbre)) continue;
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
