"use client";
// Page de test de l'agent (étape 6) : pas l'interface finale, qui sera construite plus tard.
import { useEffect, useState } from "react";

type Etape = { sorte: string; message: string; requete?: string };
type Fin = {
  statut: string;
  reponse: string;
  requete?: string;
  resultat?: { colonnes: string[]; lignes: Record<string, unknown>[]; tronque: boolean };
  dureeMs: number;
  modele?: string;
  conversation: unknown[];
  restantes?: number;
};

const EXEMPLES: Record<string, string[]> = {
  paylagune: ["Combien de clients PayLagune compte-t-elle ?", "Combien de clients y a-t-il dans chaque ville ?", "Quel agent de Bouaké a fait le plus de retraits ?"],
  pharmacie: ["Quels médicaments faut-il recommander ?", "Quel est le chiffre d'affaires du mois d'octobre 2026 ?", "Quel est le chiffre d'affaires par mode de paiement ?"],
};

function texteCellule(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return "";
  return typeof valeur === "object" ? JSON.stringify(valeur) : String(valeur);
}

export default function PageEssai() {
  const [base, setBase] = useState("paylagune");
  const [question, setQuestion] = useState("");
  const [etapes, setEtapes] = useState<Etape[]>([]);
  const [fin, setFin] = useState<Fin | null>(null);
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const [conversation, setConversation] = useState<unknown[]>([]);
  const [mesBases, setMesBases] = useState<{ id: string; nom: string; type: string }[]>([]);

  // Une personne connectée voit aussi ses propres bases dans la liste
  useEffect(() => {
    fetch("/api/bases")
      .then((r) => (r.ok ? r.json() : { bases: [] }))
      .then((corps) => setMesBases(corps.bases ?? []));
  }, []);

  async function envoyer(texte: string) {
    if (!texte.trim() || enCours) return;
    setEnCours(true);
    setEtapes([]);
    setFin(null);
    setErreur("");
    try {
      const reponse = await fetch("/api/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          base.startsWith("u:") ? { question: texte, baseId: base.slice(2), conversation } : { question: texte, base, conversation },
        ),
      });
      if (!reponse.ok || !reponse.body) {
        setErreur((await reponse.json().catch(() => null))?.erreur ?? "La demande a échoué.");
        return;
      }
      // Lecture du flux : chaque ligne est un événement JSON, affiché dès qu'il arrive
      const lecteur = reponse.body.getReader();
      const decodeur = new TextDecoder();
      let reste = "";
      for (;;) {
        const { value, done } = await lecteur.read();
        if (done) break;
        reste += decodeur.decode(value, { stream: true });
        const lignes = reste.split("\n");
        reste = lignes.pop() ?? "";
        for (const ligne of lignes.filter(Boolean)) {
          const evenement = JSON.parse(ligne);
          if (evenement.type === "etape" && evenement.sorte !== "reponse") setEtapes((avant) => [...avant, evenement]);
          if (evenement.type === "fin") {
            setFin(evenement);
            setConversation(evenement.conversation ?? []);
          }
          if (evenement.type === "erreur") setErreur(evenement.message);
        }
      }
    } catch {
      setErreur("Connexion au serveur impossible.");
    } finally {
      setEnCours(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-4xl p-6 flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold text-sarcelle">ParleÀTaBase : page de test de l&apos;agent</h1>
        <p className="text-sm text-slate-600">Bases de démonstration, données fictives, lecture seule.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="base" className="text-sm font-medium">Base interrogée</label>
        <select
          id="base"
          value={base}
          onChange={(e) => {
            setBase(e.target.value);
            setConversation([]);
          }}
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm"
        >
          <option value="paylagune">PayLagune (PostgreSQL)</option>
          <option value="pharmacie">Pharmacie des Lagunes (MongoDB)</option>
          {mesBases.map((b) => (
            <option key={b.id} value={`u:${b.id}`}>
              Ma base : {b.nom} ({b.type === "mongodb" ? "MongoDB" : "PostgreSQL"})
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setConversation([])} className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm">
          Nouvelle conversation
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(EXEMPLES[base] ?? []).map((exemple) => (
          <button key={exemple} type="button" onClick={() => setQuestion(exemple)} className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-sm text-teal-900">
            {exemple}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          envoyer(question);
        }}
        className="flex gap-3"
      >
        <label htmlFor="question" className="sr-only">Votre question</label>
        <input
          id="question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Posez votre question en français"
          className="h-11 flex-1 rounded-md border border-slate-400 bg-white px-3"
        />
        <button type="submit" disabled={enCours} className="h-11 rounded-md bg-sarcelle px-5 font-semibold text-white disabled:opacity-50">
          {enCours ? "L'agent travaille…" : "Envoyer"}
        </button>
      </form>

      {etapes.length > 0 && (
        <section aria-live="polite" className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold">Étapes de l&apos;agent</h2>
          <ol className="flex flex-col gap-2 text-sm">
            {etapes.map((etape, i) => (
              <li key={i} className={etape.sorte === "erreur" || etape.sorte === "refus" ? "text-red-700" : ""}>
                {etape.message}
                {etape.requete && <pre className="mt-1 overflow-x-auto rounded bg-slate-50 p-2 font-mono text-xs">{etape.requete}</pre>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {erreur && <p role="alert" className="text-red-700">{erreur}</p>}

      {fin && (
        <section className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-base leading-7">{fin.reponse}</p>
          <p className="text-xs text-slate-500">
            {fin.statut} · {(fin.dureeMs / 1000).toFixed(1)} s · {fin.modele} · {fin.restantes} question(s) restante(s) aujourd&apos;hui
          </p>
          {fin.resultat && fin.resultat.lignes.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>{fin.resultat.colonnes.map((c) => <th key={c} className="border-b px-2 py-1 text-left">{c}</th>)}</tr>
                </thead>
                <tbody>
                  {fin.resultat.lignes.slice(0, 20).map((ligne, i) => (
                    <tr key={i}>{fin.resultat!.colonnes.map((c) => <td key={c} className="border-b px-2 py-1">{texteCellule(ligne[c])}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
