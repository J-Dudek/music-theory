import { Structure } from '../../domaine/exercices/ordre/ordre';
import { MARGE, preparer } from './dessins-surface';

export const LETTRES_MESURES = ['A', 'B', 'C', 'D'] as const;

/** Des mesures vides, repérées par une lettre, avec leurs barres de reprise. */
export async function dessinerStructure(
  conteneur: HTMLElement,
  { mesures, reprise, volta, fin }: Structure,
  { largeurPx, echelle }: { largeurPx: number; echelle: number },
): Promise<void> {
  const { vf, contexte } = await preparer(conteneur, largeurPx, 150, echelle);
  const largeur = (largeurPx / echelle - 2 * MARGE) / mesures;
  const texte = (contenu: string, x: number, y: number, taille: number, part: number) => {
    contexte.save();
    contexte.setFont('sans-serif', taille, 'bold');
    // La largeur dépend de la police du système : on la mesure avant de placer le texte.
    contexte.fillText(contenu, x - part * contexte.measureText(contenu).width, y);
    contexte.restore();
  };
  for (let i = 0; i < mesures; i++) {
    const portee = new vf.Stave(MARGE + i * largeur, 25, largeur);
    // Depuis le début du morceau, l'usage est de ne pas écrire de barre d'ouverture.
    if (reprise && i === reprise.de && i > 0) portee.setBegBarType(vf.BarlineType.REPEAT_BEGIN);
    if (reprise && i === reprise.a) portee.setEndBarType(vf.BarlineType.REPEAT_END);
    else if (i === mesures - 1) portee.setEndBarType(vf.BarlineType.END);
    else if (i === fin) portee.setEndBarType(vf.BarlineType.DOUBLE);
    if (volta && reprise && i === reprise.a) {
      portee.setVoltaType(vf.VoltaType.BEGIN_END, '1.', 15);
    }
    if (volta && reprise && i === reprise.a + 1) {
      portee.setVoltaType(vf.VoltaType.BEGIN_END, '2.', 15);
    }
    portee.setContext(contexte).draw();
    const droite = MARGE + (i + 1) * largeur;
    texte(LETTRES_MESURES[i] ?? '', droite - largeur / 2, portee.getYForLine(4) + 28, 16, 0.5);
    if (i === fin) texte('Fine', droite, portee.getYForLine(0) - 8, 11, 1);
    if (fin !== undefined && i === mesures - 1) {
      texte('D.C. al Fine', droite, portee.getYForLine(0) - 8, 11, 1);
    }
  }
}
