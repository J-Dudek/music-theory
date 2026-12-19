import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-vie-privee',
  imports: [RouterLink],
  templateUrl: './vie-privee.html',
  styles: `
    :host {
      display: grid;
      gap: var(--j6n-space-5);
      max-width: 44rem;
      margin-inline: auto;
    }
    h1,
    h2,
    p,
    ul {
      margin: 0;
    }
    h1 {
      font-size: var(--j6n-text-2xl);
    }
    h2 {
      font-size: var(--j6n-text-lg);
    }
    section {
      display: grid;
      gap: var(--j6n-space-3);
    }
    ul {
      display: grid;
      gap: var(--j6n-space-2);
      padding-inline-start: var(--j6n-space-5);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViePrivee {}
