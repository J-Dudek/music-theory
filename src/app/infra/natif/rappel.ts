import { Injectable, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';

const CLE = 'solfa.rappel';
const ID = 1;
const TEXTE = 'Cinq minutes de solfège ? Ta portée t’attend.';

/**
 * Rappel quotidien, programmé sur l'appareil : rien ne passe par un serveur. Dans l'APK
 * seulement ; le greffon n'est chargé que là.
 */
@Injectable({ providedIn: 'root' })
export class Rappel {
  readonly possible = Capacitor.isNativePlatform();
  private readonly heureChoisie = signal<number | null>(lire());
  readonly heure = this.heureChoisie.asReadonly();

  /** « refuse » : l'utilisateur n'a pas autorisé les notifications. */
  async programmer(heure: number): Promise<'ok' | 'refuse'> {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    let droits = await LocalNotifications.checkPermissions();
    if (droits.display !== 'granted') droits = await LocalNotifications.requestPermissions();
    if (droits.display !== 'granted') return 'refuse';
    await LocalNotifications.cancel({ notifications: [{ id: ID }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: ID,
          title: 'solfa',
          body: TEXTE,
          schedule: { on: { hour: heure, minute: 0 }, allowWhileIdle: true },
          isExactNotification: false,
        },
      ],
    });
    this.retenir(heure);
    return 'ok';
  }

  async annuler(): Promise<void> {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.cancel({ notifications: [{ id: ID }] });
    this.retenir(null);
  }

  private retenir(heure: number | null): void {
    this.heureChoisie.set(heure);
    try {
      if (heure === null) localStorage.removeItem(CLE);
      else localStorage.setItem(CLE, String(heure));
    } catch {
      // Stockage refusé : le rappel reste programmé, seul l'affichage du choix se perd.
    }
  }
}

function lire(): number | null {
  try {
    const valeur = localStorage.getItem(CLE);
    return valeur === null ? null : Number(valeur);
  } catch {
    return null;
  }
}
