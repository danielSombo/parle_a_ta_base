"use client";
// Un échange de la conversation (maquette : Agent, Réponse, Précision, Échec) :
// la bulle de la question, la carte des étapes en direct, puis la réponse avec tableau, graphique et requête.
import { useEffect, useState } from "react";
import { IconeCoche } from "../icones";
import { enNombre, formatNombre, formatValeur, Graphique } from "./graphique";
import { TexteReponse } from "./texte-reponse";
import type { Echange, EtapeRecue, Fin, Resultat } from "./types";

const heure = (d: Date) => `${d.getHours()} h ${String(d.getMinutes()).padStart(2, "0")}`;
const secondes = (ms: number) => `${(ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s`;
const carte = "rounded-lg border border-slate-200 bg-white";

export function BulleQuestion({ texte, quand }: { texte: string; quand: Date }) {
  return (
    <div className="flex flex-col items-end gap-1">
      <p className="max-w-[85%] whitespace-pre-wrap rounded-[12px_12px_4px_12px] border border-teal-100 bg-teal-50 px-4 py-2.5 text-[15px]">{texte}</p>
      <span className="text-xs text-slate-500">Vous · {heure(quand)}</span>
    </div>
  );
}

function PuceEtape({ etape }: { etape: EtapeRecue }) {
  const erreur = etape.sorte === "erreur" || etape.sorte === "refus";
  return (
    <li className="flex gap-2.5 text-sm">
      <span className={`mt-0.5 flex h-[18px] w-[18px] flex-none items-center justify-center rounded-full ${erreur ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`} aria-hidden="true">
        {erreur ? <span className="text-xs font-bold">!</span> : <IconeCoche taille={12} />}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className={erreur ? "text-red-700" : "text-slate-800"}>
          {etape.message}
          <span className="sr-only">{erreur ? " (erreur)" : " (terminé)"}</span>
        </span>
        {etape.requete && (
          <code className="block truncate rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600" title={etape.requete}>{etape.requete.replace(/\s+/g, " ")}</code>
        )}
      </span>
    </li>
  );
}

/** Carte des étapes : ouverte avec un compteur pendant le travail, repliée une fois la réponse arrivée. */
export function CarteEtapes({ echange, arreter }: { echange: Echange; arreter?: () => void }) {
  const enCours = !echange.fin && !echange.erreur && !echange.arrete;
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => {
    if (!enCours) return;
    const minuteur = setInterval(() => setMaintenant(Date.now()), 200);
    return () => clearInterval(minuteur);
  }, [enCours]);
  const etapes = echange.etapes.filter((e) => e.sorte !== "reponse");
  const erreurs = etapes.filter((e) => e.sorte === "erreur").length;

  if (enCours) {
    return (
      <section className={`${carte} p-4`} aria-live="polite" aria-busy="true">
        <header className="mb-3 flex items-center gap-2.5">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-teal-100 border-t-sarcelle" aria-hidden="true" />
          <h3 className="text-sm font-semibold">L&apos;agent travaille</h3>
          <span className="font-mono text-xs text-slate-500">{secondes(maintenant - echange.heure.getTime())}</span>
          {arreter && (
            <button type="button" onClick={arreter} className="ml-auto h-9 rounded-md border border-slate-200 px-3 text-sm font-medium hover:bg-slate-50">Arrêter</button>
          )}
        </header>
        <ol className="flex flex-col gap-2.5">
          {etapes.map((e, i) => <PuceEtape key={i} etape={e} />)}
          {etapes.length === 0 && <li className="text-sm text-slate-500">Je lis la question…</li>}
        </ol>
      </section>
    );
  }
  if (etapes.length === 0) return null;
  return (
    <details className={`${carte} group px-4 py-3`}>
      <summary className="flex cursor-pointer list-none items-center gap-2 text-sm text-slate-600">
        <span className="text-slate-400 transition group-open:rotate-90" aria-hidden="true">›</span>
        Étapes de l&apos;agent : {etapes.length} étapes{echange.fin ? `, ${secondes(echange.fin.dureeMs)}` : ""}
        {erreurs > 0 && <span className="rounded bg-red-50 px-1.5 py-0.5 text-xs text-red-700">{erreurs} requête{erreurs > 1 ? "s" : ""} en erreur</span>}
      </summary>
      <ol className="mt-3 flex flex-col gap-2.5">{etapes.map((e, i) => <PuceEtape key={i} etape={e} />)}</ol>
    </details>
  );
}

function Tableau({ resultat }: { resultat: Resultat }) {
  return (
    <div className="max-h-80 overflow-auto rounded-md border border-slate-200">
      <table className="w-full border-collapse text-[13px]">
        <thead className="sticky top-0 bg-slate-50">
          <tr>{resultat.colonnes.map((c) => <th key={c} scope="col" className="border-b border-slate-200 px-3 py-2 text-left font-semibold">{c}</th>)}</tr>
        </thead>
        <tbody>
          {resultat.lignes.map((l, i) => (
            <tr key={i} className="odd:bg-white even:bg-slate-50/50">
              {resultat.colonnes.map((c) => {
                const n = enNombre(l[c]);
                const v = l[c];
                return (
                  <td key={c} className={`border-b border-slate-100 px-3 py-1.5 ${n !== null ? "text-right font-mono tabular-nums" : ""}`}>
                    {v === null || v === undefined ? <span className="text-slate-400">vide</span> : n !== null ? formatNombre(n) : formatValeur(v)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Export CSV : séparateur « ; » et BOM UTF-8, pour qu'Excel en français ouvre le fichier correctement. */
function telechargerCsv(resultat: Resultat, nom: string) {
  const cellule = (v: unknown) => {
    const t = formatValeur(v);
    return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const csv = [resultat.colonnes.map(cellule).join(";"), ...resultat.lignes.map((l) => resultat.colonnes.map((c) => cellule(l[c])).join(";"))].join("\r\n");
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  lien.download = `${nom}.csv`;
  lien.click();
  URL.revokeObjectURL(lien.href);
}

const nomFichier = (q: string) =>
  q.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "resultat";

const bouton = "flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium hover:bg-slate-50 disabled:opacity-60";

function Avis({ idJournal }: { idJournal: number }) {
  const [donne, setDonne] = useState<"utile" | "pas_utile" | null>(null);
  async function envoyer(avis: "utile" | "pas_utile") {
    setDonne(avis);
    await fetch("/api/avis", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idJournal, avis }) }).catch(() => undefined);
  }
  if (donne) return <span className="text-sm text-slate-600" role="status">Merci pour votre avis.</span>;
  return (
    <span className="flex items-center gap-2 text-sm text-slate-600">
      Cette réponse vous a aidé ?
      <button type="button" className={bouton} onClick={() => envoyer("utile")}>Utile</button>
      <button type="button" className={bouton} onClick={() => envoyer("pas_utile")}>Pas utile</button>
    </span>
  );
}

function Requete({ texte, mongo }: { texte: string; mongo: boolean }) {
  const [copie, setCopie] = useState(false);
  return (
    <div className="overflow-hidden rounded-md border border-slate-200">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
        {mongo ? "Pipeline MongoDB exécuté" : "Requête SQL exécutée"}
        <span className="rounded bg-white px-1.5 py-0.5 font-medium">{mongo ? "MongoDB" : "PostgreSQL"}</span>
        <button
          type="button"
          className="ml-auto font-medium text-sarcelle hover:underline"
          onClick={async () => {
            await navigator.clipboard.writeText(texte);
            setCopie(true);
            setTimeout(() => setCopie(false), 2000);
          }}
        >
          {copie ? "Copiée" : "Copier"}
        </button>
      </div>
      <pre className="max-h-72 overflow-auto bg-slate-900 p-3 font-mono text-xs leading-relaxed text-slate-100">{texte}</pre>
    </div>
  );
}

/** La réponse finale, selon son statut : réussie (avec ou sans données), refusée ou échec. */
export function CarteReponse({ fin, question, mongo, exemples, poser }: { fin: Fin; question: string; mongo: boolean; exemples: string[]; poser: (q: string) => void }) {
  const [voirRequete, setVoirRequete] = useState(false);
  const suggestions = exemples.slice(0, 2).map((q) => (
    <button key={q} type="button" onClick={() => poser(q)} className="rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-sm hover:border-sarcelle hover:bg-teal-50">{q}</button>
  ));

  if (fin.statut === "echec") {
    return (
      <section className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50/60 p-4">
        <h3 className="font-semibold text-red-800">Je n&apos;ai pas réussi à répondre après 3 essais.</h3>
        {fin.reponse && <TexteReponse texte={fin.reponse} />}
        <p className="text-sm text-slate-600">Essayez de reformuler, par exemple en précisant la période ou la ville. Pistes :</p>
        <div className="flex flex-wrap gap-2">{suggestions}</div>
      </section>
    );
  }
  if (fin.statut === "refusee") {
    return (
      <section className={`${carte} flex flex-col gap-3 p-4`}>
        <TexteReponse texte={fin.reponse} />
        <p className="text-sm text-slate-600">Vous pouvez demander par exemple :</p>
        <div className="flex flex-wrap gap-2">{suggestions}</div>
      </section>
    );
  }
  const r = fin.resultat;
  return (
    <section className={`${carte} flex flex-col gap-4 p-4`}>
      <TexteReponse texte={fin.reponse} />
      {r && r.lignes.length > 0 && (
        <>
          <Graphique resultat={r} />
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">
              Résultat <span className="font-normal text-slate-500">· {r.lignes.length} ligne{r.lignes.length > 1 ? "s" : ""}{r.tronque ? " (limité à 200)" : ""}</span>
            </h3>
            <Tableau resultat={r} />
          </div>
        </>
      )}
      {fin.requete && voirRequete && <Requete texte={fin.requete} mongo={mongo} />}
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        {fin.requete && (
          <button type="button" className={bouton} aria-expanded={voirRequete} onClick={() => setVoirRequete(!voirRequete)}>
            {voirRequete ? "Masquer la requête" : "Voir la requête"}
          </button>
        )}
        {r && r.lignes.length > 0 && (
          <button type="button" className={bouton} onClick={() => telechargerCsv(r, nomFichier(question))}>Télécharger en CSV</button>
        )}
        <span className="ml-auto"><Avis idJournal={fin.idJournal} /></span>
      </div>
    </section>
  );
}
