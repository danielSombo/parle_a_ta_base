// Désactiver (avec motif) ou réactiver un compte (administrateurs seulement).
import { administrateurConnecte, changerEtatCompte } from "@/lib/admin";

export async function PATCH(requete: Request, contexte: RouteContext<"/api/admin/comptes/[id]">) {
  const adminId = await administrateurConnecte();
  if (!adminId) return Response.json({ erreur: "Accès réservé aux administrateurs." }, { status: 403 });
  const { id } = await contexte.params;
  const corps = (await requete.json().catch(() => null)) as { actif?: unknown; motif?: unknown } | null;
  if (typeof corps?.actif !== "boolean") return Response.json({ erreur: "Demande incomplète." }, { status: 400 });
  const resultat = await changerEtatCompte(adminId, id, corps.actif, typeof corps.motif === "string" ? corps.motif : "");
  return Response.json(resultat, { status: resultat.ok ? 200 : 400 });
}
