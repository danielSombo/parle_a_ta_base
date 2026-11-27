// Bases de l'utilisateur connecté : liste (GET), test de connexion ou ajout (POST).
import { ajouterBase, listerBases, testerBase, type FormulaireBase } from "@/lib/bases-utilisateurs";
import { profilConnecte } from "@/lib/limites";

export async function GET() {
  const profilId = await profilConnecte();
  if (!profilId) return Response.json({ erreur: "Connectez-vous pour voir vos bases." }, { status: 401 });
  return Response.json({ bases: await listerBases(profilId) });
}

export async function POST(requete: Request) {
  const profilId = await profilConnecte();
  if (!profilId) return Response.json({ erreur: "Connectez-vous pour ajouter une base." }, { status: 401 });
  const corps = (await requete.json().catch(() => null)) as { action?: string; formulaire?: FormulaireBase } | null;
  if (!corps?.formulaire || (corps.formulaire.type !== "postgresql" && corps.formulaire.type !== "mongodb")) {
    return Response.json({ erreur: "Formulaire incomplet." }, { status: 400 });
  }
  if (corps.action === "tester") return Response.json(await testerBase(corps.formulaire));
  const resultat = await ajouterBase(profilId, corps.formulaire);
  return Response.json(resultat, { status: resultat.ok ? 201 : 400 });
}
