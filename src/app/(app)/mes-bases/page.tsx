"use client";
// Mes bases (maquette « Mes bases » et « Supprimer une base ») : les démos, puis les bases de l'utilisateur
// avec Interroger, Tester, Renommer et Supprimer.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BASES_DEMO, useEtatApp } from "@/components/etat-app";
import { IconeBase, IconePlus } from "@/components/icones";

type Base = { id: string; nom: string; type: "postgresql" | "mongodb"; hote: string; nomBase: string; dateAjout: string };
type Etat = { enCours?: boolean; ok?: boolean; texte?: string };

const bouton = "flex h-9 items-center rounded-md border border-slate-200 bg-white px-3 text-sm font-medium hover:bg-slate-50 disabled:opacity-60";
const nomType = (t: string) => (t === "mongodb" ? "MongoDB" : "PostgreSQL");
const unite = (t: string, n: number) => `${n} ${t === "mongodb" ? "collection" : "table"}${n > 1 ? "s" : ""}`;

export default function MesBases() {
  const { moi, choisirBase, nouvelleConversation, rafraichir } = useEtatApp();
  const routeur = useRouter();
  const [bases, setBases] = useState<Base[] | null>(null);
  const [etats, setEtats] = useState<Record<string, Etat>>({});
  const [aSupprimer, setASupprimer] = useState<Base | null>(null);
  const [annonce, setAnnonce] = useState("");

  const charger = useCallback(async () => {
    const reponse = await fetch("/api/bases");
    if (reponse.ok) setBases((await reponse.json()).bases);
  }, []);
  useEffect(() => {
    // Chargement de la liste : le setState se fait après la réponse du serveur
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (moi?.connecte) charger();
  }, [moi?.connecte, charger]);

  function interroger(cle: string) {
    choisirBase(cle);
    nouvelleConversation();
    routeur.push("/");
  }

  async function tester(b: Base) {
    setEtats((e) => ({ ...e, [b.id]: { enCours: true } }));
    const corps = await fetch(`/api/bases/${b.id}`, { method: "POST" }).then((r) => r.json()).catch(() => ({ ok: false, erreur: "Le serveur ne répond pas." }));
    setEtats((e) => ({ ...e, [b.id]: corps.ok ? { ok: true, texte: `Connectée · ${unite(b.type, corps.tables.length)}` } : { ok: false, texte: corps.erreur } }));
  }

  async function renommer(b: Base, nom: string) {
    const corps = await fetch(`/api/bases/${b.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nom }) }).then((r) => r.json());
    if (!corps.ok) return corps.erreur as string;
    await Promise.all([charger(), rafraichir()]);
    setAnnonce(`La base s'appelle maintenant « ${nom.trim()} ».`);
    return "";
  }

  async function supprimer(b: Base) {
    await fetch(`/api/bases/${b.id}`, { method: "DELETE" });
    setASupprimer(null);
    await Promise.all([charger(), rafraichir()]);
    setAnnonce(`La base « ${b.nom} » a été supprimée.`);
  }

  if (moi && !moi.connecte) {
    return (
      <div className="mx-auto flex w-full max-w-[880px] flex-col gap-3 px-6 py-10">
        <h1 className="text-3xl font-bold tracking-tight">Mes bases</h1>
        <p className="text-slate-600">Créez un compte gratuit pour connecter vos bases PostgreSQL ou MongoDB.</p>
        <p className="flex gap-3">
          <Link href="/inscription" className="flex h-11 items-center rounded-md bg-sarcelle px-4 text-sm font-semibold text-white">Créer un compte</Link>
          <Link href="/connexion" className="flex h-11 items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium">Se connecter</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[880px] flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight">Mes bases</h1>
          <p className="text-slate-600">L&apos;agent interroge chaque base en lecture seule.</p>
        </div>
        <Link href="/mes-bases/ajouter" className="flex h-11 items-center gap-2 rounded-md bg-sarcelle px-4 text-sm font-semibold text-white hover:bg-sarcelle-fonce">
          <IconePlus taille={16} />
          Ajouter une base
        </Link>
      </div>
      <p role="status" className="sr-only">{annonce}</p>

      <ul className="flex flex-col gap-3">
        {BASES_DEMO.map((d) => (
          <Carte key={d.cle} nom={d.nom} type={d.type} badge="Démo" detail="Base de démonstration, données fictives">
            <span className="text-sm text-green-700">Toujours disponible</span>
            <button type="button" className={`${bouton} ml-auto`} onClick={() => interroger(d.cle)}>Interroger</button>
          </Carte>
        ))}
        {bases?.map((b) => (
          <Carte key={b.id} nom={b.nom} type={b.type} detail={`${b.hote} · ${b.nomBase} · ajoutée le ${new Date(b.dateAjout).toLocaleDateString("fr-FR")}`}>
            <EtatTest etat={etats[b.id]} />
            <span className="ml-auto flex flex-wrap gap-2">
              <button type="button" className={bouton} onClick={() => interroger(`u:${b.id}`)}>Interroger</button>
              <button type="button" className={bouton} disabled={etats[b.id]?.enCours} onClick={() => tester(b)}>{etats[b.id]?.enCours ? "Test en cours…" : "Tester"}</button>
              <Renommer base={b} renommer={renommer} />
              <button type="button" className={`${bouton} text-red-700 hover:bg-red-50`} onClick={() => setASupprimer(b)}>Supprimer</button>
            </span>
          </Carte>
        ))}
      </ul>
      {bases?.length === 0 && (
        <p className="rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600">
          Vous n&apos;avez encore ajouté aucune base. <Link href="/mes-bases/ajouter" className="font-medium text-sarcelle hover:underline">Ajouter une base</Link>
        </p>
      )}
      {!bases && moi?.connecte && <p className="text-sm text-slate-500">Chargement de vos bases…</p>}

      {aSupprimer && <FenetreSupprimer base={aSupprimer} annuler={() => setASupprimer(null)} confirmer={() => supprimer(aSupprimer)} />}
    </div>
  );
}

function Carte({ nom, type, badge, detail, children }: { nom: string; type: string; badge?: string; detail: string; children: React.ReactNode }) {
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-md bg-teal-50 text-sarcelle"><IconeBase /></span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="flex flex-wrap items-center gap-2 font-semibold">
            {nom}
            {badge && <span className="rounded bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200">{badge}</span>}
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700">{nomType(type)}</span>
          </h2>
          <p className="truncate text-sm text-slate-500">{detail}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">{children}</div>
    </li>
  );
}

function EtatTest({ etat }: { etat?: Etat }) {
  if (!etat?.texte) return <span className="text-sm text-slate-500">Pas encore testée</span>;
  return (
    <span className={`flex items-center gap-1.5 text-sm ${etat.ok ? "text-green-700" : "text-red-700"}`}>
      <span aria-hidden="true" className={`h-[7px] w-[7px] rounded-full ${etat.ok ? "bg-green-700" : "bg-red-700"}`} />
      {etat.texte}
    </span>
  );
}

function Renommer({ base, renommer }: { base: Base; renommer: (b: Base, nom: string) => Promise<string> }) {
  const [ouvert, setOuvert] = useState(false);
  const [nom, setNom] = useState(base.nom);
  const [erreur, setErreur] = useState("");
  if (!ouvert) return <button type="button" className={bouton} onClick={() => setOuvert(true)}>Renommer</button>;
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const message = await renommer(base, nom);
        setErreur(message);
        if (!message) setOuvert(false);
      }}
    >
      <label htmlFor={`nom-${base.id}`} className="sr-only">Nouveau nom de la base</label>
      <input id={`nom-${base.id}`} value={nom} maxLength={60} onChange={(e) => setNom(e.target.value)} autoFocus className="h-9 rounded-md border border-[#8391A5] px-2 text-sm" />
      <button type="submit" className={bouton}>Enregistrer</button>
      <button type="button" className={bouton} onClick={() => { setOuvert(false); setNom(base.nom); setErreur(""); }}>Annuler</button>
      {erreur && <span role="alert" className="text-sm text-red-700">{erreur}</span>}
    </form>
  );
}

function FenetreSupprimer({ base, annuler, confirmer }: { base: Base; annuler: () => void; confirmer: () => void }) {
  const bouton = useRef<HTMLButtonElement>(null);
  const [enCours, setEnCours] = useState(false);
  useEffect(() => bouton.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onKeyDown={(e) => e.key === "Escape" && annuler()}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="suppr-titre" aria-describedby="suppr-texte" className="flex w-full max-w-md flex-col gap-3 rounded-xl bg-white p-6 shadow-2xl">
        <h2 id="suppr-titre" className="text-lg font-bold">Supprimer la base {base.nom} ?</h2>
        <p id="suppr-texte" className="text-sm text-slate-600">
          Elle sera retirée de ParleÀTaBase. Vos données ne sont pas touchées : elles restent sur votre serveur. Vos questions passées restent dans vos statistiques.
        </p>
        <div className="mt-2 flex justify-end gap-2">
          <button ref={bouton} type="button" onClick={annuler} className="h-11 rounded-md border border-slate-200 px-4 text-sm font-medium hover:bg-slate-50">Annuler</button>
          <button
            type="button"
            disabled={enCours}
            onClick={() => { setEnCours(true); confirmer(); }}
            className="h-11 rounded-md bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
          >
            {enCours ? "Suppression…" : "Supprimer"}
          </button>
        </div>
      </div>
    </div>
  );
}
