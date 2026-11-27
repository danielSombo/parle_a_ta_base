// Réveil quotidien : une petite lecture sur chaque service gratuit, pour qu'aucun ne se mette en pause
// (Supabase après 7 jours sans activité, MongoDB Atlas après 30 jours). Appelée une fois par jour par Vercel Cron
// (voir vercel.json), qui envoie l'en-tête « Authorization: Bearer <CRON_SECRET> ».
import { ouvrirBaseDemo } from "@/lib/bases";
import { supabaseService } from "@/lib/supabase/serveur";

async function verifier(nom: string, action: () => Promise<unknown>): Promise<[string, string]> {
  try {
    await action();
    return [nom, "actif"];
  } catch (erreur) {
    return [nom, `erreur : ${(erreur as Error).message.slice(0, 120)}`];
  }
}

export async function GET(requete: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || requete.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ erreur: "Non autorisé." }, { status: 401 });
  }

  const resultats = await Promise.all([
    verifier("supabase", async () => {
      const { error } = await supabaseService().from("profils").select("id", { count: "exact", head: true });
      if (error) throw new Error(error.message);
    }),
    verifier("mongodb_atlas", async () => {
      const base = ouvrirBaseDemo("pharmacie");
      try {
        await base.executerRequete(JSON.stringify({ collection: "clients", pipeline: [{ $count: "n" }] }));
      } finally {
        await base.fermer();
      }
    }),
    verifier("neon", async () => {
      const base = ouvrirBaseDemo("paylagune");
      try {
        await base.executerRequete("SELECT 1 AS ok");
      } finally {
        await base.fermer();
      }
    }),
  ]);
  const services = Object.fromEntries(resultats);
  const toutActif = resultats.every(([, etat]) => etat === "actif");
  return Response.json({ date: new Date().toISOString(), services }, { status: toutActif ? 200 : 503 });
}
