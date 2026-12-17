import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { histogramme } from '../../../domaine/rythme/statistiques';

const LARGEUR_CLASSE_MS = 20;
const LIMITE_MS = 200;

@Component({
  selector: 'app-histogramme-ecarts',
  templateUrl: './histogramme-ecarts.html',
  styleUrl: './histogramme-ecarts.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistogrammeEcarts {
  /** Écarts en ms : négatif = en avance. */
  readonly ecarts = input.required<readonly number[]>();
  /** Fenêtre d'acceptation, surlignée autour de zéro. */
  readonly fenetreMs = input<number | null>(null);

  protected readonly limiteMs = LIMITE_MS;
  protected readonly donnees = computed(() =>
    histogramme(this.ecarts(), { largeurMs: LARGEUR_CLASSE_MS, limiteMs: LIMITE_MS }),
  );
  protected readonly maximum = computed(() =>
    Math.max(1, ...this.donnees().classes.map((c) => c.effectif)),
  );
  protected readonly bande = computed(() => {
    const fenetre = this.fenetreMs();
    if (fenetre === null) return null;
    const borne = Math.min(fenetre, LIMITE_MS);
    return {
      gauche: ((LIMITE_MS - borne) / (2 * LIMITE_MS)) * 100,
      largeur: (borne / LIMITE_MS) * 50 * 2,
    };
  });
  protected readonly description = computed(() => {
    const { classes, enDessous, auDessus } = this.donnees();
    const parties = classes
      .filter((c) => c.effectif > 0)
      .map((c) => `${c.effectif} entre ${c.debutMs} et ${c.finMs} ms`);
    if (enDessous > 0) parties.push(`${enDessous} à plus de ${LIMITE_MS} ms d’avance`);
    if (auDessus > 0) parties.push(`${auDessus} à plus de ${LIMITE_MS} ms de retard`);
    return `Répartition des écarts : ${parties.join(', ') || 'aucune frappe'}.`;
  });
}
