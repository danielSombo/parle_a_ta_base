// Les bases connectées par les utilisateurs inscrits : ajout (après un test de connexion), liste, suppression,
// et ouverture pour l'agent. Le mot de passe est chiffré et n'est jamais renvoyé au navigateur ni à l'IA.
import { ouvrirConnecteur, type ConnecteurBase, type TypeBase } from "./bases";
import { chiffrer, dechiffrer } from "./chiffrement";
import { supabaseService } from "./supabase/serveur";

export type FormulaireBase =
  | { type: "postgresql"; nom: string; hote: string; port: number; nomBase: string; utilisateur: string; motDePasse: string; ssl: boolean }
  | { type: "mongodb"; nom: string; chaine: string; nomBase: string };

/** Ce que le navigateur reçoit : jamais le mot de passe. */
export type BaseAffichee = { id: string; nom: string; type: TypeBase; hote: string; nomBase: string; dateAjout: string };

type LigneBase = {
  id: string;
  nom: string;
  type_base: TypeBase;
  hote: string;
  port: number | null;
  nom_base: string;
  utilisateur: string;
  mot_de_passe_chiffre: string;
  ssl: boolean;
  date_ajout: string;
};

/** Adresse interne (localhost, réseau privé) : refusée en ligne, pour ne pas sonder le réseau du serveur. */
function adresseInterne(hote: string): boolean {
  const h = hote.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h === "::1" ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    /^169\.254\./.test(h) ||
    h === "0.0.0.0"
  );
}

/** Vérifie le formulaire et le découpe en champs à enregistrer (mot de passe en clair, pas encore chiffré). */
export function lireFormulaire(f: FormulaireBase): { erreur: string } | Omit<LigneBase, "id" | "date_ajout" | "mot_de_passe_chiffre"> & { motDePasse: string } {
  const nom = f.nom?.trim();
  if (!nom || nom.length > 60) return { erreur: "Donnez un nom à la base (60 caractères au maximum)." };
  if (!f.nomBase?.trim()) return { erreur: "Le nom de la base est obligatoire." };
  if (f.type === "postgresql") {
    if (!f.hote?.trim() || !f.utilisateur?.trim() || !f.motDePasse) return { erreur: "L'adresse, l'utilisateur et le mot de passe sont obligatoires." };
    const port = Number(f.port) || 5432;
    if (port < 1 || port > 65535) return { erreur: "Le port doit être compris entre 1 et 65535." };
    return { nom, type_base: "postgresql", hote: f.hote.trim(), port, nom_base: f.nomBase.trim(), utilisateur: f.utilisateur.trim(), motDePasse: f.motDePasse, ssl: f.ssl !== false };
  }
  let url: URL;
  try {
    url = new URL(f.chaine?.trim());
  } catch {
    return { erreur: "La chaîne de connexion doit ressembler à mongodb+srv://utilisateur:motdepasse@cluster0.exemple.mongodb.net" };
  }
  if (!/^mongodb(\+srv)?:$/.test(url.protocol) || !url.username || !url.password) {
    return { erreur: "La chaîne de connexion doit commencer par mongodb+srv:// et contenir l'utilisateur et le mot de passe." };
  }
  return {
    nom,
    type_base: "mongodb",
    hote: `${url.protocol}//${url.host}`,
    port: null,
    nom_base: f.nomBase.trim(),
    utilisateur: decodeURIComponent(url.username),
    motDePasse: decodeURIComponent(url.password),
    ssl: true,
  };
}

/** Reconstruit l'adresse de connexion complète (mot de passe en clair, côté serveur seulement). */
function adresseDeConnexion(b: Pick<LigneBase, "type_base" | "hote" | "port" | "nom_base" | "utilisateur" | "ssl">, motDePasse: string): string {
  const u = encodeURIComponent(b.utilisateur);
  const m = encodeURIComponent(motDePasse);
  if (b.type_base === "postgresql") {
    return `postgresql://${u}:${m}@${b.hote}:${b.port ?? 5432}/${encodeURIComponent(b.nom_base)}?sslmode=${b.ssl ? "require" : "disable"}`;
  }
  const [protocole, hote] = b.hote.split("//");
  return `${protocole}//${u}:${m}@${hote}/${encodeURIComponent(b.nom_base)}?retryWrites=true&w=majority`;
}

/** Teste la connexion en lisant la structure : renvoie le nombre de tables ou de collections, ou une erreur claire. */
export async function testerBase(f: FormulaireBase): Promise<{ ok: true; tables: string[] } | { ok: false; erreur: string }> {
  const lu = lireFormulaire(f);
  if ("erreur" in lu) return { ok: false, erreur: lu.erreur };
  const hote = lu.type_base === "postgresql" ? lu.hote : lu.hote.split("//")[1];
  if (process.env.NODE_ENV === "production" && adresseInterne(hote)) {
    return {
      ok: false,
      erreur: "Une base installée seulement sur votre ordinateur ou sur un réseau privé n'est pas accessible depuis Internet : elle doit être hébergée en ligne.",
    };
  }
  const connecteur = ouvrirConnecteur(lu.type_base, adresseDeConnexion(lu, lu.motDePasse));
  try {
    const structure = await connecteur.listerTables();
    return { ok: true, tables: structure.tables.map((t) => t.nom) };
  } catch {
    return { ok: false, erreur: "Impossible de joindre la base. Vérifiez l'adresse, le port, le nom de la base, l'utilisateur et le mot de passe." };
  } finally {
    await connecteur.fermer();
  }
}

/** Ajoute une base APRÈS un test de connexion réussi ; le mot de passe est chiffré avant l'enregistrement. */
export async function ajouterBase(profilId: string, f: FormulaireBase): Promise<{ ok: true; base: BaseAffichee } | { ok: false; erreur: string }> {
  const test = await testerBase(f);
  if (!test.ok) return test;
  const lu = lireFormulaire(f);
  if ("erreur" in lu) return { ok: false, erreur: lu.erreur };
  const { motDePasse, ...champs } = lu;
  const { data, error } = await supabaseService()
    .from("bases_connectees")
    .insert({ ...champs, profil_id: profilId, mot_de_passe_chiffre: chiffrer(motDePasse) })
    .select("id, nom, type_base, hote, nom_base, date_ajout")
    .single();
  if (error || !data) return { ok: false, erreur: "L'enregistrement de la base a échoué." };
  return { ok: true, base: { id: data.id, nom: data.nom, type: data.type_base, hote: data.hote, nomBase: data.nom_base, dateAjout: data.date_ajout } };
}

export async function listerBases(profilId: string): Promise<BaseAffichee[]> {
  const { data } = await supabaseService()
    .from("bases_connectees")
    .select("id, nom, type_base, hote, nom_base, date_ajout")
    .eq("profil_id", profilId)
    .order("date_ajout");
  return (data ?? []).map((b) => ({ id: b.id, nom: b.nom, type: b.type_base, hote: b.hote, nomBase: b.nom_base, dateAjout: b.date_ajout }));
}

/** Supprime une base de l'utilisateur ; ses questions restent dans le journal, sans lien (RG2). */
export async function supprimerBase(profilId: string, id: string): Promise<boolean> {
  const { count } = await supabaseService().from("bases_connectees").delete({ count: "exact" }).eq("id", id).eq("profil_id", profilId);
  return (count ?? 0) > 0;
}

/** Renomme une base de l'utilisateur (seulement le nom affiché). */
export async function renommerBase(profilId: string, id: string, nom: string): Promise<{ ok: true } | { ok: false; erreur: string }> {
  const propre = nom.trim();
  if (!propre || propre.length > 60) return { ok: false, erreur: "Donnez un nom à la base (60 caractères au maximum)." };
  const { count } = await supabaseService().from("bases_connectees").update({ nom: propre }, { count: "exact" }).eq("id", id).eq("profil_id", profilId);
  return count ? { ok: true } : { ok: false, erreur: "Base introuvable." };
}

/** Teste une base déjà enregistrée (page « Mes bases ») : nombre de tables ou de collections, ou une erreur. */
export async function testerBaseEnregistree(profilId: string, id: string): Promise<{ ok: true; tables: string[] } | { ok: false; erreur: string } | null> {
  const ouverte = await ouvrirBaseUtilisateur(profilId, id);
  if (!ouverte) return null;
  try {
    const structure = await ouverte.connecteur.listerTables();
    return { ok: true, tables: structure.tables.map((t) => t.nom) };
  } catch {
    return { ok: false, erreur: "Connexion impossible. Le serveur est peut-être arrêté, ou le mot de passe a changé." };
  } finally {
    await ouverte.connecteur.fermer();
  }
}

/** Ouvre la base d'un utilisateur pour l'agent : le mot de passe n'est déchiffré qu'à ce moment-là. */
export async function ouvrirBaseUtilisateur(profilId: string, id: string): Promise<{ connecteur: ConnecteurBase; nom: string; type: TypeBase } | null> {
  const { data } = await supabaseService()
    .from("bases_connectees")
    .select("*")
    .eq("id", id)
    .eq("profil_id", profilId)
    .single<LigneBase>();
  if (!data) return null;
  const adresse = adresseDeConnexion(data, dechiffrer(data.mot_de_passe_chiffre));
  return { connecteur: ouvrirConnecteur(data.type_base, adresse), nom: data.nom, type: data.type_base };
}
