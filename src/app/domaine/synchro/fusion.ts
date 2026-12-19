/** Profil tel qu'il voyage : la modification la plus récente l'emporte. */
export interface ProfilDate {
  modifieLe: number;
}

/**
 * Le journal ne fait que grandir : seules les séances que le serveur n'a pas encore
 * partent. Deux appareils fusionnent ainsi sans conflit, par identifiant.
 */
export function aEnvoyer<T extends { id: string }>(
  seances: readonly T[],
  dejaSurLeServeur: ReadonlySet<string>,
): T[] {
  return seances.filter((s) => !dejaSurLeServeur.has(s.id));
}

export function profilRetenu(
  local: ProfilDate,
  distant: ProfilDate | null,
): 'envoyer' | 'appliquer' | 'rien' {
  // Un profil jamais modifié vaut les réglages par défaut : rien à imposer au serveur.
  if (distant === null) return local.modifieLe > 0 ? 'envoyer' : 'rien';
  if (local.modifieLe > distant.modifieLe) return 'envoyer';
  return distant.modifieLe > local.modifieLe ? 'appliquer' : 'rien';
}
