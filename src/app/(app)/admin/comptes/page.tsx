"use client";
// Comptes (maquette « Comptes » et « Désactiver un compte », F19) : recherche, pages, désactivation avec motif, réactivation.
import { useCallback, useEffect, useRef, useState } from "react";
import { AccesRefuse } from "@/components/acces-refuse";

type Compte = { id: string; email: string; role: string; actif: boolean; motif: string | null; inscription: string; bases: number; questions30Jours: number; derniereQuestion: string | null };
type Liste = { comptes: Compte[]; total: number; parPage: number };

const bouton = "h-9 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium hover:bg-slate-50 disabled:opacity-50";
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "–");

export default function Comptes() {
  const [liste, setListe] = useState<Liste | null>(null);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");
  const [page, setPage] = useState(0);
  const [aDesactiver, setADesactiver] = useState<Compte | null>(null);
  const [annonce, setAnnonce] = useState("");

  const charger = useCallback(async (texte: string, numero: number) => {
    const r = await fetch(`/api/admin/comptes?recherche=${encodeURIComponent(texte)}&page=${numero}`);
    const corps = await r.json();
    if (r.ok) setListe(corps);
    else setErreur(corps.erreur ?? "Chargement impossible.");
  }, []);

  useEffect(() => {
    // Recherche « en direct », 300 ms après la dernière frappe ; le setState se fait après la réponse du serveur
    const minuteur = setTimeout(() => charger(recherche, page), 300);
    return () => clearTimeout(minuteur);
  }, [recherche, page, charger]);

  async function changer(c: Compte, actif: boolean, motif = "") {
    const r = await fetch(`/api/admin/comptes/${c.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ actif, motif }) });
    const corps = await r.json();
    if (!corps.ok) return corps.erreur as string;
    setAnnonce(actif ? `Le compte ${c.email} est réactivé.` : `Le compte ${c.email} est désactivé.`);
    await charger(recherche, page);
    return "";
  }

  if (erreur) return <AccesRefuse texte={erreur} />;
  const pages = liste ? Math.max(1, Math.ceil(liste.total / liste.parPage)) : 1;

  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-4 py-8 sm:px-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Administration</p>
        <h1 className="text-3xl font-bold tracking-tight">Comptes</h1>
        <p className="mt-1 text-slate-600">{liste ? `${liste.total} compte${liste.total > 1 ? "s" : ""} · ` : ""}Les comptes inscrits, leur activité et leur état.</p>
      </div>
      <p role="status" className="sr-only">{annonce}</p>

      <div className="max-w-sm">
        <label htmlFor="recherche" className="sr-only">Rechercher un compte</label>
        <input
          id="recherche"
          type="search"
          value={recherche}
          onChange={(e) => {
            setRecherche(e.target.value);
            setPage(0);
          }}
          placeholder="Rechercher un compte"
          className="h-11 w-full rounded-md border border-[#8391A5] bg-white px-3 text-[15px] outline-none focus:border-sarcelle focus:ring-2 focus:ring-teal-100"
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              {["E-mail", "Inscription", "Bases", "Questions (30 j)", "Dernière question", "État", "Action"].map((t) => (
                <th key={t} scope="col" className="border-b border-slate-200 px-4 py-2.5 font-medium">{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {liste?.comptes.map((c) => (
              <tr key={c.id} className="border-b border-slate-100 align-middle last:border-0">
                <td className="px-4 py-2.5">
                  <span className="font-medium">{c.email}</span>
                  {c.role === "administrateur" && <span className="ml-2 rounded bg-teal-50 px-1.5 py-0.5 text-xs font-medium text-sarcelle-fonce">Administrateur</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{date(c.inscription)}</td>
                <td className="px-4 py-2.5 tabular-nums">{c.bases}</td>
                <td className="px-4 py-2.5 tabular-nums">{c.questions30Jours}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">{date(c.derniereQuestion)}</td>
                <td className="px-4 py-2.5">
                  {c.actif ? (
                    <span className="flex items-center gap-1.5 text-green-700"><span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-green-700" />Actif</span>
                  ) : (
                    <span className="flex flex-col">
                      <span className="flex items-center gap-1.5 text-red-700"><span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-red-700" />Désactivé</span>
                      {c.motif && <span className="text-xs text-slate-500">Motif : {c.motif}</span>}
                    </span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  {c.role === "administrateur" ? (
                    <span className="text-xs text-slate-400">–</span>
                  ) : c.actif ? (
                    <button type="button" className={`${bouton} text-red-700 hover:bg-red-50`} onClick={() => setADesactiver(c)}>Désactiver</button>
                  ) : (
                    <button type="button" className={bouton} onClick={() => changer(c, true)}>Réactiver</button>
                  )}
                </td>
              </tr>
            ))}
            {liste?.comptes.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">Aucun compte trouvé.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <nav className="flex items-center justify-end gap-2" aria-label="Pages">
        <span className="mr-2 text-sm text-slate-600">Page {page + 1} sur {pages}</span>
        <button type="button" className={bouton} disabled={page === 0} onClick={() => setPage(page - 1)}>Précédent</button>
        <button type="button" className={bouton} disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Suivant</button>
      </nav>

      {aDesactiver && (
        <FenetreDesactiver
          compte={aDesactiver}
          annuler={() => setADesactiver(null)}
          confirmer={async (motif) => {
            const message = await changer(aDesactiver, false, motif);
            if (!message) setADesactiver(null);
            return message;
          }}
        />
      )}
    </div>
  );
}

function FenetreDesactiver({ compte, annuler, confirmer }: { compte: Compte; annuler: () => void; confirmer: (motif: string) => Promise<string> }) {
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState("");
  const [enCours, setEnCours] = useState(false);
  const champ = useRef<HTMLTextAreaElement>(null);
  useEffect(() => champ.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onKeyDown={(e) => e.key === "Escape" && annuler()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="desac-titre"
        className="flex w-full max-w-md flex-col gap-3 rounded-xl bg-white p-6 shadow-2xl"
        onSubmit={async (e) => {
          e.preventDefault();
          setEnCours(true);
          setErreur(await confirmer(motif));
          setEnCours(false);
        }}
      >
        <h2 id="desac-titre" className="text-lg font-bold">Désactiver le compte {compte.email} ?</h2>
        <p className="text-sm text-slate-600">La personne ne pourra plus se connecter.</p>
        <label htmlFor="motif" className="text-sm font-medium">Motif</label>
        <textarea ref={champ} id="motif" value={motif} maxLength={300} rows={3} onChange={(e) => setMotif(e.target.value)} aria-describedby="motif-aide" className="rounded-md border border-[#8391A5] p-2.5 text-[15px] outline-none focus:border-sarcelle focus:ring-2 focus:ring-teal-100" />
        <p id="motif-aide" className="-mt-2 text-xs text-slate-500">Visible seulement par les administrateurs.</p>
        {erreur && <p role="alert" className="text-sm text-red-700">{erreur}</p>}
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={annuler} className="h-11 rounded-md border border-slate-200 px-4 text-sm font-medium hover:bg-slate-50">Annuler</button>
          <button type="submit" disabled={enCours || !motif.trim()} className="h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50">
            {enCours ? "Un instant…" : "Désactiver"}
          </button>
        </div>
      </form>
    </div>
  );
}
