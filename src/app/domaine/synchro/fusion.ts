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

/**
 * Profil d'un enfant, synchronisé seulement si l'adulte l'a activé. `dejaEnLigne` : le
 * serveur l'avait ; s'il ne l'a plus, il a été effacé ailleurs et ne doit pas revenir.
 */
export function profilEnfantRetenu(
  local: (ProfilDate & { synchronise: boolean }) | null,
  distant: ProfilDate | null,
  dejaEnLigne: boolean,
): 'envoyer' | 'appliquer' | 'desactiver' | 'rien' {
  if (distant !== null && (local === null || !local.synchronise)) return 'appliquer';
  if (local === null || !local.synchronise) return 'rien';
  if (distant === null) return dejaEnLigne ? 'desactiver' : 'envoyer';
  return profilRetenu(local, distant);
}
