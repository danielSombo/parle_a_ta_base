// Qui pose la question, combien de questions il lui reste aujourd'hui, et le journal des questions.
// Tout se calcule côté serveur à partir du journal (pas de table « compteur » : règle RG5).
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import type { TypeBase } from "./bases";
import { supabaseService, supabaseUtilisateur } from "./supabase/serveur";

export const LIMITE_VISITEUR = 5;
export const LIMITE_INSCRIT = 30;
/** Plafond global : toutes les questions des visiteurs réunis, par jour (protège le quota de l'IA). */
export const PLAFOND_VISITEURS = 150;

const COOKIE_VISITEUR = "pab_visiteur";

export type Auteur = { sorte: "inscrit"; profilId: string } | { sorte: "visiteur"; visiteurId: string };

/** Début du jour en heure d'Abidjan (UTC) : les compteurs repartent à zéro à minuit. */
export function debutDuJour(): string {
  const maintenant = new Date();
  return new Date(Date.UTC(maintenant.getUTCFullYear(), maintenant.getUTCMonth(), maintenant.getUTCDate())).toISOString();
}

/** Rôle du profil (« utilisateur » ou « administrateur »). */
export async function roleDuProfil(profilId: string): Promise<string> {
  const { data } = await supabaseService().from("profils").select("role").eq("id", profilId).single();
  return data?.role ?? "utilisateur";
}

/** Identifiant du profil connecté et actif, ou null. */
export async function profilConnecte(): Promise<string | null> {
  const { data } = await (await supabaseUtilisateur()).auth.getUser();
  if (!data.user) return null;
  const { data: profil } = await supabaseService().from("profils").select("actif").eq("id", data.user.id).single();
  return profil?.actif ? data.user.id : null;
}

/**
 * Identifie l'auteur : la personne connectée (compte actif), sinon un visiteur reconnu par un cookie httpOnly
 * (illisible par le JavaScript de la page). Un nouveau visiteur reçoit un identifiant au hasard.
 */
export async function identifierAuteur(): Promise<Auteur | { refus: string }> {
  const { data } = await (await supabaseUtilisateur()).auth.getUser();
  const service = supabaseService();
  if (data.user) {
    const { data: profil } = await service.from("profils").select("actif").eq("id", data.user.id).single();
    if (!profil?.actif) return { refus: "Ce compte a été désactivé. Contactez l'administrateur." };
    return { sorte: "inscrit", profilId: data.user.id };
  }

  const magasin = await cookies();
  const enregistre = magasin.get(COOKIE_VISITEUR)?.value;
  const identifiant = enregistre && /^[0-9a-f-]{36}$/.test(enregistre) ? enregistre : randomUUID();
  await service
    .from("visiteurs")
    .upsert({ id: identifiant, derniere_visite: new Date().toISOString() }, { onConflict: "id" });
  if (identifiant !== enregistre) {
    magasin.set(COOKIE_VISITEUR, identifiant, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 365,
      path: "/",
    });
  }
  return { sorte: "visiteur", visiteurId: identifiant };
}

/** Questions restantes aujourd'hui pour cet auteur (et refus si le plafond global des visiteurs est atteint). */
export async function questionsRestantes(auteur: Auteur): Promise<{ restantes: number; limite: number; message?: string }> {
  const service = supabaseService();
  const depuis = debutDuJour();
  const colonne = auteur.sorte === "inscrit" ? "profil_id" : "visiteur_id";
  const valeur = auteur.sorte === "inscrit" ? auteur.profilId : auteur.visiteurId;
  const limite = auteur.sorte === "inscrit" ? LIMITE_INSCRIT : LIMITE_VISITEUR;

  const { count } = await service
    .from("journal_questions")
    .select("id", { count: "exact", head: true })
    .eq(colonne, valeur)
    .gte("date_question", depuis);
  const restantes = Math.max(0, limite - (count ?? 0));
  if (restantes === 0) {
    return {
      restantes,
      limite,
      message:
        auteur.sorte === "inscrit"
          ? `Vous avez utilisé vos ${LIMITE_INSCRIT} questions d'aujourd'hui. Revenez demain.`
          : `Vous avez utilisé vos ${LIMITE_VISITEUR} questions d'aujourd'hui. Créez un compte gratuit pour en avoir ${LIMITE_INSCRIT} par jour, ou revenez demain.`,
    };
  }

  if (auteur.sorte === "visiteur") {
    const { count: total } = await service
      .from("journal_questions")
      .select("id", { count: "exact", head: true })
      .not("visiteur_id", "is", null)
      .gte("date_question", depuis);
    if ((total ?? 0) >= PLAFOND_VISITEURS) {
      return {
        restantes: 0,
        limite,
        message: "Beaucoup de visiteurs ont utilisé l'application aujourd'hui. Créez un compte gratuit pour continuer, ou revenez demain.",
      };
    }
  }
  return { restantes, limite };
}

/** Écrit la question dans le journal au départ (statut « en_cours ») : elle compte dès qu'elle est envoyée (E1). */
export async function journalDebut(auteur: Auteur, question: string, typeBase: TypeBase, baseId?: string): Promise<number | null> {
  const { data } = await supabaseService()
    .from("journal_questions")
    .insert({
      profil_id: auteur.sorte === "inscrit" ? auteur.profilId : null,
      visiteur_id: auteur.sorte === "visiteur" ? auteur.visiteurId : null,
      base_id: baseId ?? null,
      type_base: typeBase,
      question,
    })
    .select("id")
    .single();
  return data?.id ?? null;
}

/** Complète la ligne du journal à la fin : statut, requête, nombre d'essais, durée (jamais les résultats : RG4). */
export async function journalFin(
  id: number | null,
  fin: { statut: "reussie" | "echec" | "refusee" | "arretee"; requete?: string; nbEssais: number; dureeMs: number },
): Promise<void> {
  if (id === null) return;
  await supabaseService()
    .from("journal_questions")
    .update({ statut: fin.statut, requete: fin.requete ?? null, nb_essais: fin.nbEssais, duree_ms: fin.dureeMs })
    .eq("id", id);
}
