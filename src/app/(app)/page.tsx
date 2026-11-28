"use client";
// Écran de l'agent (maquette : Accueil, Agent, Réponse, Précision, Échec, Limite).
// La question part vers /api/question ; les étapes arrivent en direct (une ligne JSON par événement).
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BulleQuestion, CarteEtapes, CarteReponse } from "@/components/agent/echange";
import { PRESENTATIONS } from "@/components/agent/exemples";
import type { Echange, EtapeRecue, Fin } from "@/components/agent/types";
import { useEtatApp } from "@/components/etat-app";
import { IconeBase } from "@/components/icones";

export default function PageAgent() {
  const { base, numeroConversation } = useEtatApp();
  // La clé change avec la base ou « Nouvelle conversation » : React recrée l'écran, donc tout est vidé.
  return <EcranAgent key={`${base.cle}:${numeroConversation}`} />;
}

const QUESTION_MAX = 500;

function EcranAgent() {
  const { base, moi, setRestantes, rafraichir } = useEtatApp();
  const presentation = PRESENTATIONS[base.cle];
  const exemples = presentation?.exemples.map((e) => e.question) ?? [];
  const [echanges, setEchanges] = useState<Echange[]>([]);
  const [conversation, setConversation] = useState<unknown[]>([]);
  const [saisie, setSaisie] = useState("");
  const [limite, setLimite] = useState(false);
  const controleur = useRef<AbortController | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const enCours = echanges.some((e) => !e.fin && !e.erreur && !e.arrete);

  useEffect(() => {
    if (echanges.length) fin.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [echanges]);

  const modifier = (index: number, f: (e: Echange) => Echange) => setEchanges((avant) => avant.map((e, i) => (i === index ? f(e) : e)));

  async function poser(texte: string) {
    const question = texte.trim().slice(0, QUESTION_MAX);
    if (!question || enCours) return;
    if (moi && moi.restantes === 0) return setLimite(true);
    setSaisie("");
    const index = echanges.length;
    setEchanges((avant) => [...avant, { question, heure: new Date(), etapes: [] }]);
    const arret = new AbortController();
    controleur.current = arret;
    try {
      const reponse = await fetch("/api/question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, conversation, ...(base.demo ? { base: base.cle } : { baseId: base.cle.slice(2) }) }),
        signal: arret.signal,
      });
      if (reponse.status === 429) {
        setRestantes(0);
        setEchanges((avant) => avant.slice(0, index));
        setSaisie(question);
        return setLimite(true);
      }
      if (!reponse.ok || !reponse.body) {
        const corps = await reponse.json().catch(() => ({}));
        return modifier(index, (e) => ({ ...e, erreur: corps.erreur ?? "Le serveur ne répond pas. Réessayez." }));
      }
      // Lecture du flux : chaque ligne complète est un événement JSON
      const lecteur = reponse.body.getReader();
      const decodeur = new TextDecoder();
      let tampon = "";
      for (;;) {
        const { value, done } = await lecteur.read();
        if (done) break;
        tampon += decodeur.decode(value, { stream: true });
        const lignes = tampon.split("\n");
        tampon = lignes.pop() ?? "";
        for (const ligne of lignes.filter(Boolean)) {
          const ev = JSON.parse(ligne) as ({ type: "etape" } & EtapeRecue) | ({ type: "fin" } & Fin) | { type: "erreur"; message: string };
          if (ev.type === "etape") modifier(index, (e) => ({ ...e, etapes: [...e.etapes, ev] }));
          else if (ev.type === "fin") {
            modifier(index, (e) => ({ ...e, fin: ev }));
            setConversation(ev.conversation);
            setRestantes(ev.restantes);
          } else modifier(index, (e) => ({ ...e, erreur: ev.message }));
        }
      }
    } catch {
      if (arret.signal.aborted) {
        modifier(index, (e) => ({ ...e, arrete: true }));
        rafraichir(); // la question arrêtée compte quand même : on relit le compteur sur le serveur
      }
      else modifier(index, (e) => ({ ...e, erreur: "La connexion a été coupée. Vérifiez Internet puis réessayez." }));
    } finally {
      controleur.current = null;
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-1 flex-col px-4 sm:px-6">
      <div className="flex flex-1 flex-col gap-5 py-8">
        {echanges.length === 0 ? (
          <Accueil poser={poser} />
        ) : (
          <>
            <p className="text-center text-xs text-slate-500">
              Aujourd&apos;hui, {new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}
            </p>
            {echanges.map((e, i) => (
              <div key={i} className="flex flex-col gap-3">
                <BulleQuestion texte={e.question} quand={e.heure} />
                <CarteEtapes echange={e} arreter={() => controleur.current?.abort()} />
                {e.fin && <CarteReponse fin={e.fin} question={e.question} mongo={base.type === "mongodb"} exemples={exemples} poser={poser} />}
                {e.erreur && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{e.erreur}</p>}
                {e.arrete && <p className="text-sm text-slate-500">Vous avez arrêté l&apos;agent. Posez une autre question quand vous voulez.</p>}
              </div>
            ))}
          </>
        )}
        <div ref={fin} />
      </div>

      <form
        className="sticky bottom-0 bg-slate-50 pb-4 pt-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          poser(saisie);
        }}
      >
        <div className="flex items-end gap-2 rounded-xl border border-slate-200 bg-slate-100 p-2 focus-within:border-sarcelle">
          <label htmlFor="question" className="sr-only">Votre question</label>
          <textarea
            id="question"
            rows={1}
            value={saisie}
            maxLength={QUESTION_MAX}
            onChange={(ev) => setSaisie(ev.target.value)}
            onKeyDown={(ev) => {
              if (ev.key === "Enter" && !ev.shiftKey) {
                ev.preventDefault();
                poser(saisie);
              }
            }}
            placeholder="Posez votre question…"
            className="max-h-40 min-h-11 flex-1 resize-none bg-transparent px-2 py-2.5 text-[15px] outline-none placeholder:text-slate-500"
          />
          {enCours ? (
            <button type="button" onClick={() => controleur.current?.abort()} className="h-11 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold hover:bg-slate-50">Arrêter</button>
          ) : (
            <button type="submit" disabled={!saisie.trim()} className="h-11 rounded-md bg-sarcelle px-4 text-sm font-semibold text-white hover:bg-sarcelle-fonce disabled:opacity-50">Envoyer</button>
          )}
        </div>
        <p className="mt-2 text-center text-xs text-slate-500">L&apos;agent n&apos;exécute que des requêtes en lecture seule : les données ne sont jamais modifiées.</p>
      </form>

      {limite && <FenetreLimite connecte={!!moi?.connecte} limite={moi?.limite ?? 5} fermer={() => setLimite(false)} />}
    </div>
  );
}

function Accueil({ poser }: { poser: (q: string) => void }) {
  const { base } = useEtatApp();
  const p = PRESENTATIONS[base.cle];
  const langage = base.type === "mongodb" ? "MongoDB" : "SQL";
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Posez une question à la base {base.nom}</h1>
        <p className="text-slate-600">L&apos;agent écrit et exécute la requête {langage} pour vous, en lecture seule. Vous voyez chaque étape.</p>
      </div>
      <section className="flex gap-3 rounded-lg border border-slate-200 bg-white p-4" aria-labelledby="pres-base">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-md bg-teal-50 text-sarcelle"><IconeBase /></span>
        <div className="flex flex-col gap-1.5">
          <h2 id="pres-base" className="font-semibold">{p ? "La base de démonstration" : "Votre base"}</h2>
          {p ? (
            <>
              <p className="text-xs text-slate-500">{p.resume}</p>
              <p className="text-sm text-slate-700">{p.description}</p>
              <p className="flex flex-wrap gap-1.5">
                {p.tables.map((t) => <code key={t} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">{t}</code>)}
              </p>
            </>
          ) : (
            <p className="text-sm text-slate-700">{base.type === "mongodb" ? "MongoDB" : "PostgreSQL"} · connectée en lecture seule. Demandez par exemple combien de lignes contient une table, ou les 10 dernières entrées.</p>
          )}
        </div>
      </section>
      {p && (
        <section aria-labelledby="exemples" className="flex flex-col gap-3">
          <h2 id="exemples" className="text-sm font-semibold text-slate-700">Essayez une de ces questions</h2>
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {p.exemples.map((e) => (
              <li key={e.question}>
                <button type="button" onClick={() => poser(e.question)} className="flex h-full w-full flex-col gap-1 rounded-lg border border-slate-200 bg-white p-3.5 text-left hover:border-sarcelle hover:bg-teal-50">
                  <span className="text-xs font-semibold uppercase tracking-wider text-sarcelle">{e.theme}</span>
                  <span className="text-sm text-slate-900">{e.question}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function FenetreLimite({ connecte, limite, fermer }: { connecte: boolean; limite: number; fermer: () => void }) {
  const [demain] = useState(() => new Date(Date.now() + 86_400_000).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }));
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => bouton.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onKeyDown={(e) => e.key === "Escape" && fermer()}>
      <div role="dialog" aria-modal="true" aria-labelledby="limite-titre" className="flex w-full max-w-md flex-col gap-3 rounded-xl bg-white p-6 shadow-2xl">
        <h2 id="limite-titre" className="text-lg font-bold">Vous avez utilisé vos {limite} questions d&apos;aujourd&apos;hui.</h2>
        <p className="text-sm text-slate-600">
          {connecte
            ? `Vos ${limite} questions reviennent demain, le ${demain}.`
            : "Créez un compte gratuit pour avoir 30 questions par jour et connecter vos propres bases PostgreSQL ou MongoDB. Sinon, revenez demain."}
        </p>
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <button ref={bouton} type="button" onClick={fermer} className="h-11 rounded-md border border-slate-200 px-4 text-sm font-medium hover:bg-slate-50">Revenir demain</button>
          {!connecte && (
            <Link href="/inscription" className="flex h-11 items-center rounded-md bg-sarcelle px-4 text-sm font-semibold text-white hover:bg-sarcelle-fonce">Créer un compte gratuit</Link>
          )}
        </div>
      </div>
    </div>
  );
}
