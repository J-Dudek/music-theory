import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Micro } from '../../../infra/micro/micro';

/** Prévient quand le micro est refusé ou absent. */
@Component({
  selector: 'app-etat-micro',
  template: `
    @switch (micro.etat()) {
      @case ('refuse') {
        <p role="alert">
          Le micro n’est pas autorisé. Tu peux le permettre dans les réglages du navigateur ou du
          téléphone, puis réessayer.
        </p>
      }
      @case ('indisponible') {
        <p role="alert">Aucun micro n’est disponible sur cet appareil ou dans ce navigateur.</p>
      }
    }
  `,
  styles: ':host { display: contents; } p { margin: 0; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EtatMicro {
  protected readonly micro = inject(Micro);
}
