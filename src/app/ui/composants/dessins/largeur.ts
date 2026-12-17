import { afterNextRender, DestroyRef, ElementRef, inject, signal, Signal } from '@angular/core';

/**
 * Largeur disponible pour un composant, suivie au redimensionnement. On mesure l'hôte :
 * VexFlow fixe la largeur du conteneur qu'il remplit.
 */
export function suivreLargeur(): Signal<number> {
  const largeur = signal(0);
  const destroyRef = inject(DestroyRef);
  const hote = inject<ElementRef<HTMLElement>>(ElementRef);
  afterNextRender(() => {
    const observateur = new ResizeObserver(([entree]) => {
      if (entree) largeur.set(Math.floor(entree.contentRect.width));
    });
    observateur.observe(hote.nativeElement);
    destroyRef.onDestroy(() => observateur.disconnect());
  });
  return largeur;
}

export function variableCss(element: HTMLElement, nom: string, defaut: number): number {
  return parseFloat(getComputedStyle(element).getPropertyValue(nom)) || defaut;
}
