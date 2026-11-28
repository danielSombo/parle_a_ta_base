// Administration (F18, F19) : statistiques d'usage et gestion des comptes.
// Tout passe par le serveur avec la clé secrète, APRÈS avoir vérifié que la personne connectée est administrateur.
// Jamais affichés : les résultats des requêtes, le nom des bases des utilisateurs, leurs mots de passe.
import { debutDuJour, PLAFOND_VISITEURS, roleDuProfil } from "./limites";
import { supabaseService, supabaseUtilisateur } from "./supabase/serveur";

const JOUR = 86_400_000;

/** Identifiant de l'administrateur connecté (compte actif, rôle administrateur), ou null. */
export async function administrateurConnecte(): Promise<string | null> {
  const { data } = await (await supabaseUtilisateur()).auth.getUser();
  if (!data.user) return null;
  const { data: profil } = await supabaseService().from("profils").select("actif, role").eq("id", data.user.id).single();
  return profil?.actif && profil.role === "administrateur" ? data.user.id : null;
}

type Ligne = { profil_id: string | null; visiteur_id: string | null; base_id: string | null; type_base: string; question: string; statut: string; nb_essais: number; avis: string | null; date_question: string };

export async function statistiques() {
  const service = supabaseService();
  const aujourdhui = debutDuJour();
  const depuis30 = new Date(Date.parse(aujourdhui) - 29 * JOUR).toISOString();
  const depuis7 = new Date(Date.parse(aujourdhui) - 6 * JOUR).toISOString();

  const [{ count: comptes }, { data: journal }, { data: bases }, { count: visiteursDuJour }] = await Promise.all([
    service.from("profils").select("id", { count: "exact", head: true }),
    service
      .from("journal_questions")
      .select("profil_id, visiteur_id, base_id, type_base, question, statut, nb_essais, avis, date_question")
      .gte("date_question", depuis30)
      .order("date_question", { ascending: false })
      .returns<Ligne[]>(),
    service.from("bases_connectees").select("type_base"),
    service.from("visiteurs").select("id", { count: "exact", head: true }).gte("derniere_visite", aujourdhui),
  ]);
  const lignes = journal ?? [];
  const duJour = lignes.filter((l) => l.date_question >= aujourdhui);
  // Une question arrêtée par l'utilisateur n'est ni une réussite ni un échec de l'agent
  const terminees = lignes.filter((l) => l.statut !== "en_cours" && l.statut !== "arretee");
  const compter = (statut: string) => terminees.filter((l) => l.statut === statut).length;

  // Questions par jour sur 30 jours, visiteurs et inscrits séparés
  const parJour = Array.from({ length: 30 }, (_, i) => {
    const debut = new Date(Date.parse(depuis30) + i * JOUR).toISOString();
    const fin = new Date(Date.parse(debut) + JOUR).toISOString();
    const jour = lignes.filter((l) => l.date_question >= debut && l.date_question < fin);
    return { date: debut.slice(0, 10), visiteurs: jour.filter((l) => l.visiteur_id).length, inscrits: jour.filter((l) => l.profil_id).length };
  });

  return {
    date: new Date().toISOString(),
    comptes: comptes ?? 0,
    actifs7Jours: new Set(lignes.filter((l) => l.profil_id && l.date_question >= depuis7).map((l) => l.profil_id)).size,
    visiteursAujourdhui: visiteursDuJour ?? 0,
    questionsAujourdhui: duJour.length,
    questionsVisiteursAujourdhui: duJour.filter((l) => l.visiteur_id).length,
    plafondVisiteurs: PLAFOND_VISITEURS,
    parJour,
    statuts: { total: terminees.length, reussie: compter("reussie"), echec: compter("echec"), refusee: compter("refusee") },
    basesParType: {
      postgresql: (bases ?? []).filter((b) => b.type_base === "postgresql").length,
      mongodb: (bases ?? []).filter((b) => b.type_base === "mongodb").length,
    },
    avis: { utile: lignes.filter((l) => l.avis === "utile").length, pasUtile: lignes.filter((l) => l.avis === "pas_utile").length },
    // Seulement la question, le type de base, la date et le nombre d'essais : ni requête, ni résultat, ni nom de base
    echecs: lignes
      .filter((l) => l.statut === "echec")
      .slice(0, 10)
      .map((l) => ({ question: l.question, typeBase: l.type_base, demo: !l.base_id, date: l.date_question, essais: l.nb_essais })),
  };
}

export type CompteAffiche = {
  id: string;
  email: string;
  role: string;
  actif: boolean;
  motif: string | null;
  inscription: string;
  bases: number;
  questions30Jours: number;
  derniereQuestion: string | null;
};

const PAR_PAGE = 20;

export async function listerComptes(recherche: string, page: number): Promise<{ comptes: CompteAffiche[]; total: number; parPage: number }> {
  const service = supabaseService();
  let requete = service
    .from("profils")
    .select("id, email, role, actif, motif_desactivation, date_inscription", { count: "exact" })
    .order("date_inscription", { ascending: false })
    .range(page * PAR_PAGE, page * PAR_PAGE + PAR_PAGE - 1);
  // La recherche est un simple « contient » sur l'e-mail ; les caractères spéciaux du filtre sont retirés
  const propre = recherche.replace(/[%_,()*\\]/g, "").trim().slice(0, 100);
  if (propre) requete = requete.ilike("email", `%${propre}%`);
  const { data: profils, count } = await requete;
  const ids = (profils ?? []).map((p) => p.id);
  if (!ids.length) return { comptes: [], total: count ?? 0, parPage: PAR_PAGE };

  const depuis30 = new Date(Date.parse(debutDuJour()) - 29 * JOUR).toISOString();
  const [{ data: bases }, { data: questions }] = await Promise.all([
    service.from("bases_connectees").select("profil_id").in("profil_id", ids),
    service.from("journal_questions").select("profil_id, date_question").in("profil_id", ids).order("date_question", { ascending: false }),
  ]);
  return {
    total: count ?? 0,
    parPage: PAR_PAGE,
    comptes: (profils ?? []).map((p) => {
      const siennes = (questions ?? []).filter((q) => q.profil_id === p.id);
      return {
        id: p.id,
        email: p.email,
        role: p.role,
        actif: p.actif,
        motif: p.motif_desactivation,
        inscription: p.date_inscription,
        bases: (bases ?? []).filter((b) => b.profil_id === p.id).length,
        questions30Jours: siennes.filter((q) => q.date_question >= depuis30).length,
        derniereQuestion: siennes[0]?.date_question ?? null,
      };
    }),
  };
}

/** Désactive (avec un motif) ou réactive un compte. Un administrateur ne peut pas se désactiver lui-même ni un autre administrateur. */
export async function changerEtatCompte(adminId: string, id: string, actif: boolean, motif: string): Promise<{ ok: true } | { ok: false; erreur: string }> {
  if (id === adminId) return { ok: false, erreur: "Vous ne pouvez pas désactiver votre propre compte." };
  if (!actif && (await roleDuProfil(id)) === "administrateur") return { ok: false, erreur: "Un compte administrateur ne peut pas être désactivé ici." };
  const propre = motif.trim().slice(0, 300);
  if (!actif && !propre) return { ok: false, erreur: "Indiquez le motif de la désactivation." };
  const { count } = await supabaseService()
    .from("profils")
    .update({ actif, motif_desactivation: actif ? null : propre }, { count: "exact" })
    .eq("id", id);
  return count ? { ok: true } : { ok: false, erreur: "Compte introuvable." };
}
