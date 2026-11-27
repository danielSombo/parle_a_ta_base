/** Résultat de la vérification d'une requête (barrière 2 de la triple barrière). */
export type Verification = { autorisee: true } | { autorisee: false; raison: string };

export const AUTORISEE: Verification = { autorisee: true };

export function refusee(raison: string): Verification {
  return { autorisee: false, raison };
}
