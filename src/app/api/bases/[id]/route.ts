// Une base de l'utilisateur connecté (seulement la sienne) : tester (POST), renommer (PATCH), supprimer (DELETE).
import { renommerBase, supprimerBase, testerBaseEnregistree } from "@/lib/bases-utilisateurs";
import { profilConnecte } from "@/lib/limites";

const nonConnecte = () => Response.json({ erreur: "Connectez-vous." }, { status: 401 });

export async function POST(_requete: Request, contexte: RouteContext<"/api/bases/[id]">) {
  const profilId = await profilConnecte();
  if (!profilId) return nonConnecte();
  const { id } = await contexte.params;
  const resultat = await testerBaseEnregistree(profilId, id);
  return resultat ? Response.json(resultat) : Response.json({ erreur: "Base introuvable." }, { status: 404 });
}

export async function PATCH(requete: Request, contexte: RouteContext<"/api/bases/[id]">) {
  const profilId = await profilConnecte();
  if (!profilId) return nonConnecte();
  const { id } = await contexte.params;
  const corps = (await requete.json().catch(() => null)) as { nom?: unknown } | null;
  if (typeof corps?.nom !== "string") return Response.json({ erreur: "Nom manquant." }, { status: 400 });
  const resultat = await renommerBase(profilId, id, corps.nom);
  return Response.json(resultat, { status: resultat.ok ? 200 : 400 });
}

export async function DELETE(_requete: Request, contexte: RouteContext<"/api/bases/[id]">) {
  const profilId = await profilConnecte();
  if (!profilId) return nonConnecte();
  const { id } = await contexte.params;
  const supprimee = await supprimerBase(profilId, id);
  return supprimee ? new Response(null, { status: 204 }) : Response.json({ erreur: "Base introuvable." }, { status: 404 });
}
