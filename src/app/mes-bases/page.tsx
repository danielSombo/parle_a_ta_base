"use client";
// Page de test « Mes bases » (étape 7) : la vraie interface viendra à l'étape 9.
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Base = { id: string; nom: string; type: string; hote: string; nomBase: string };

const VIDE = { nom: "", hote: "", port: "5432", nomBase: "", utilisateur: "", motDePasse: "", ssl: true, chaine: "" };

export default function MesBases() {
  const [bases, setBases] = useState<Base[] | null>(null);
  const [erreurPage, setErreurPage] = useState("");
  const [type, setType] = useState<"postgresql" | "mongodb">("mongodb");
  const [f, setF] = useState(VIDE);
  const [message, setMessage] = useState({ texte: "", erreur: false });
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(async () => {
    const reponse = await fetch("/api/bases");
    const corps = await reponse.json();
    if (!reponse.ok) return setErreurPage(corps.erreur);
    setBases(corps.bases);
  }, []);
  useEffect(() => {
    // Chargement initial de la liste : le setState se fait après la réponse du serveur
    // eslint-disable-next-line react-hooks/set-state-in-effect
    charger();
  }, [charger]);

  const formulaire = () =>
    type === "postgresql"
      ? { type, nom: f.nom, hote: f.hote, port: Number(f.port), nomBase: f.nomBase, utilisateur: f.utilisateur, motDePasse: f.motDePasse, ssl: f.ssl }
      : { type, nom: f.nom, chaine: f.chaine, nomBase: f.nomBase };

  async function envoyer(action: "tester" | "ajouter") {
    setEnCours(true);
    setMessage({ texte: "", erreur: false });
    const reponse = await fetch("/api/bases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, formulaire: formulaire() }),
    });
    const corps = await reponse.json();
    setEnCours(false);
    if (!corps.ok) return setMessage({ texte: corps.erreur ?? "Échec.", erreur: true });
    if (action === "tester") {
      return setMessage({ texte: `Connexion réussie : ${corps.tables.length} ${type === "mongodb" ? "collections" : "tables"} trouvées (${corps.tables.join(", ")}).`, erreur: false });
    }
    setMessage({ texte: "Base enregistrée.", erreur: false });
    setF(VIDE);
    charger();
  }

  async function supprimer(id: string) {
    await fetch(`/api/bases/${id}`, { method: "DELETE" });
    charger();
  }

  const champ = (cle: keyof typeof VIDE, libelle: string, typeChamp = "text") => (
    <label className="flex flex-col gap-1 text-sm">
      {libelle}
      <input
        type={typeChamp}
        value={String(f[cle])}
        onChange={(e) => setF({ ...f, [cle]: e.target.value })}
        className="h-10 rounded-md border border-slate-400 px-3"
        autoComplete="off"
      />
    </label>
  );

  if (erreurPage) {
    return (
      <main className="mx-auto max-w-2xl p-6 flex flex-col gap-3">
        <p>{erreurPage}</p>
        <Link href="/connexion" className="text-sarcelle underline">Se connecter</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl p-6 flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-sarcelle">Mes bases (page de test)</h1>

      <ul className="flex flex-col gap-2">
        {bases?.length === 0 && <li className="text-sm text-slate-600">Aucune base pour l&apos;instant.</li>}
        {bases?.map((b) => (
          <li key={b.id} className="flex items-center justify-between rounded-md border border-slate-200 bg-white p-3 text-sm">
            <span><strong>{b.nom}</strong> · {b.type} · {b.nomBase}</span>
            <button type="button" onClick={() => supprimer(b.id)} className="text-red-700 underline">Supprimer</button>
          </li>
        ))}
      </ul>

      <section className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Ajouter une base</h2>
        <div className="flex gap-3 text-sm">
          {(["mongodb", "postgresql"] as const).map((t) => (
            <label key={t} className="flex items-center gap-2">
              <input type="radio" name="type" checked={type === t} onChange={() => setType(t)} />
              {t === "mongodb" ? "MongoDB" : "PostgreSQL"}
            </label>
          ))}
        </div>
        {champ("nom", "Nom dans l'application (ex. Ma pharmacie)")}
        {type === "mongodb" ? (
          <>
            {champ("chaine", "Chaîne de connexion (mongodb+srv://utilisateur:motdepasse@cluster...)", "password")}
            {champ("nomBase", "Nom de la base (ex. pharmacie)")}
          </>
        ) : (
          <>
            {champ("hote", "Adresse du serveur")}
            {champ("port", "Port")}
            {champ("nomBase", "Nom de la base")}
            {champ("utilisateur", "Utilisateur")}
            {champ("motDePasse", "Mot de passe", "password")}
          </>
        )}
        <p className="text-xs text-slate-600">
          Conseil : utilisez un compte qui peut seulement lire vos données. L&apos;agent envoie à l&apos;IA la structure de la base,
          5 lignes d&apos;exemple et les résultats : n&apos;utilisez pas de données sensibles. Votre mot de passe est chiffré et
          n&apos;est jamais envoyé à l&apos;IA.
        </p>
        <div className="flex gap-3">
          <button type="button" disabled={enCours} onClick={() => envoyer("tester")} className="h-10 rounded-md border border-slate-300 px-4">Tester la connexion</button>
          <button type="button" disabled={enCours} onClick={() => envoyer("ajouter")} className="h-10 rounded-md bg-sarcelle px-4 font-semibold text-white">Enregistrer</button>
        </div>
        {message.texte && <p role={message.erreur ? "alert" : "status"} className={`text-sm ${message.erreur ? "text-red-700" : "text-green-800"}`}>{message.texte}</p>}
      </section>
      <Link href="/essai" className="text-sarcelle underline">Poser une question</Link>
    </main>
  );
}
