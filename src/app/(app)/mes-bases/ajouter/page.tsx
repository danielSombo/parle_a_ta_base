"use client";
// Ajouter une base (maquette « Ajouter une base », test réussi, test raté).
// « Enregistrer » ne s'active qu'après un test de connexion réussi ET la case « J'ai compris » cochée.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useEtatApp } from "@/components/etat-app";
import { IconeBouclier } from "@/components/icones";

type Type = "postgresql" | "mongodb";
const VIDE = { nom: "", hote: "", port: "5432", nomBase: "", utilisateur: "", motDePasse: "", ssl: true, chaine: "" };
type Test = { pour: string; ok: boolean; texte: string };

const champ = "h-11 w-full rounded-md border border-[#8391A5] bg-white px-3 text-[15px] outline-none focus:border-sarcelle focus:ring-2 focus:ring-teal-100";
const encadre = "flex flex-col gap-2 rounded-lg border p-4";

function Saisie(p: { id: string; libelle: string; valeur: string; onChange: (v: string) => void; aide?: string; secret?: boolean; type?: string; placeholder?: string }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={p.id} className="text-sm font-medium">{p.libelle}</label>
      <div className="relative flex">
        <input
          id={p.id}
          type={p.secret && !visible ? "password" : (p.type ?? "text")}
          value={p.valeur}
          placeholder={p.placeholder}
          onChange={(e) => p.onChange(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          aria-describedby={p.aide ? `${p.id}-aide` : undefined}
          className={`${champ} ${p.secret ? "pr-12" : ""}`}
        />
        {p.secret && (
          <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Masquer" : "Afficher"} aria-pressed={visible} className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-slate-500 hover:text-slate-900">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {visible && <path d="m3 3 18 18" />}
            </svg>
          </button>
        )}
      </div>
      {p.aide && <p id={`${p.id}-aide`} className="text-[13px] text-slate-500">{p.aide}</p>}
    </div>
  );
}

export default function AjouterBase() {
  const { moi, rafraichir } = useEtatApp();
  const routeur = useRouter();
  const [type, setType] = useState<Type>("postgresql");
  const [f, setF] = useState(VIDE);
  const [compris, setCompris] = useState(false);
  const [test, setTest] = useState<Test | null>(null);
  const [enCours, setEnCours] = useState<"tester" | "ajouter" | null>(null);
  const [erreur, setErreur] = useState("");
  const maj = (cle: keyof typeof VIDE) => (v: string | boolean) => setF((avant) => ({ ...avant, [cle]: v }));

  const formulaire =
    type === "postgresql"
      ? { type, nom: f.nom, hote: f.hote, port: Number(f.port), nomBase: f.nomBase, utilisateur: f.utilisateur, motDePasse: f.motDePasse, ssl: f.ssl }
      : { type, nom: f.nom, chaine: f.chaine, nomBase: f.nomBase };
  const empreinte = JSON.stringify(formulaire);
  // Le test ne vaut que pour les valeurs testées : si un champ change, il faut retester.
  const testValide = test?.pour === empreinte && test.ok;

  async function envoyer(action: "tester" | "ajouter") {
    setEnCours(action);
    setErreur("");
    const corps = await fetch("/api/bases", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, formulaire }) })
      .then((r) => r.json())
      .catch(() => ({ ok: false, erreur: "Le serveur ne répond pas. Réessayez." }));
    setEnCours(null);
    if (action === "tester") {
      const unite = type === "mongodb" ? "collection" : "table";
      return setTest({
        pour: empreinte,
        ok: !!corps.ok,
        texte: corps.ok ? `${corps.tables.length} ${unite}${corps.tables.length > 1 ? "s" : ""} trouvée${corps.tables.length > 1 ? "s" : ""} (${corps.tables.slice(0, 8).join(", ")}${corps.tables.length > 8 ? "…" : ""}).` : corps.erreur,
      });
    }
    if (!corps.ok) return setErreur(corps.erreur ?? "L'enregistrement a échoué.");
    await rafraichir();
    routeur.push("/mes-bases");
  }

  if (moi && !moi.connecte) {
    return (
      <div className="mx-auto w-full max-w-[720px] px-6 py-10">
        <p className="text-slate-600">Connectez-vous pour ajouter vos bases. <Link href="/connexion" className="font-medium text-sarcelle hover:underline">Se connecter</Link></p>
      </div>
    );
  }

  const nomPourSql = f.nomBase.trim() || "votre_base";
  return (
    <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-1">
        <Link href="/mes-bases" className="text-sm text-sarcelle hover:underline">← Mes bases</Link>
        <h1 className="text-3xl font-bold tracking-tight">Ajouter une base</h1>
        <p className="text-slate-600">Renseignez les informations de connexion. L&apos;agent utilisera cette base uniquement en lecture.</p>
      </div>

      <form
        className="flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (testValide && compris) envoyer("ajouter");
        }}
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">Type de base</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {([
              ["postgresql", "PostgreSQL", "Base relationnelle · tables, SQL"],
              ["mongodb", "MongoDB", "Base NoSQL · collections, documents"],
            ] as const).map(([valeur, nom, texte]) => (
              <label key={valeur} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 ${type === valeur ? "border-sarcelle bg-teal-50" : "border-slate-200 bg-white hover:bg-slate-50"}`}>
                <input type="radio" name="type" value={valeur} checked={type === valeur} onChange={() => setType(valeur)} className="mt-1 accent-[#0f766e]" />
                <span className="flex flex-col">
                  <span className="font-semibold">{nom}</span>
                  <span className="text-[13px] text-slate-600">{texte}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
          <legend className="px-1 text-sm font-semibold">Connexion</legend>
          <Saisie id="nom" libelle="Nom dans l'application" valeur={f.nom} onChange={maj("nom")} aide="Le nom affiché dans vos bases et dans la barre latérale." />
          {type === "postgresql" ? (
            <>
              <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
                <Saisie id="hote" libelle="Adresse du serveur" valeur={f.hote} onChange={maj("hote")} placeholder="ep-exemple.eu-central-1.aws.neon.tech" />
                <Saisie id="port" libelle="Port" type="number" valeur={f.port} onChange={maj("port")} />
              </div>
              <p className="-mt-2 text-[13px] text-slate-500">Le port 5432 se remplit tout seul pour PostgreSQL.</p>
              <Saisie id="nomBase" libelle="Nom de la base" valeur={f.nomBase} onChange={maj("nomBase")} />
              <Saisie id="utilisateur" libelle="Utilisateur" valeur={f.utilisateur} onChange={maj("utilisateur")} />
              <Saisie id="mdp" libelle="Mot de passe" secret valeur={f.motDePasse} onChange={maj("motDePasse")} aide="Il ne sera plus jamais affiché après l'enregistrement, et n'est jamais envoyé à l'IA." />
              <label className="flex items-start gap-3">
                <input type="checkbox" checked={f.ssl} onChange={(e) => maj("ssl")(e.target.checked)} className="mt-1 h-4 w-4 accent-[#0f766e]" />
                <span className="flex flex-col">
                  <span className="text-sm font-medium">Connexion chiffrée (SSL)</span>
                  <span className="text-[13px] text-slate-500">Recommandée pour une base hébergée en ligne.</span>
                </span>
              </label>
            </>
          ) : (
            <>
              <Saisie
                id="chaine"
                libelle="Chaîne de connexion"
                secret
                valeur={f.chaine}
                onChange={maj("chaine")}
                placeholder="mongodb+srv://utilisateur:motdepasse@cluster0.exemple.mongodb.net"
                aide="Vous la trouvez dans MongoDB Atlas, bouton Connect, puis Drivers. Le mot de passe qu'elle contient est chiffré, comme les autres."
              />
              <Saisie id="nomBase" libelle="Nom de la base" valeur={f.nomBase} onChange={maj("nomBase")} />
            </>
          )}
        </fieldset>

        <section className={`${encadre} border-green-200 bg-green-50/60`} aria-labelledby="conseil">
          <h2 id="conseil" className="flex items-center gap-2 text-sm font-semibold text-green-900"><IconeBouclier />Conseil de sécurité</h2>
          <p className="text-sm text-slate-700">Utilisez un compte qui peut seulement lire vos données.</p>
          {type === "postgresql" ? (
            <>
              <p className="text-sm text-slate-700">Avec un compte administrateur, en remplaçant le mot de passe par le vôtre :</p>
              <pre className="overflow-x-auto rounded-md bg-slate-900 p-3 font-mono text-xs leading-relaxed text-slate-100">
                {`CREATE USER parleatabase_lecture WITH PASSWORD 'mot_de_passe_solide';
GRANT CONNECT ON DATABASE ${nomPourSql} TO parleatabase_lecture;
GRANT USAGE ON SCHEMA public TO parleatabase_lecture;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO parleatabase_lecture;`}
              </pre>
            </>
          ) : (
            <p className="text-sm text-slate-700">
              Dans MongoDB Atlas, menu <strong>Database Access</strong>, créez un utilisateur avec le rôle <strong>read</strong> sur votre base seulement. Rôle à choisir :{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">read@{nomPourSql}</code>
            </p>
          )}
        </section>

        <section className={`${encadre} border-amber-200 bg-amber-50/60`} aria-labelledby="envoye-ia">
          <h2 id="envoye-ia" className="text-sm font-semibold text-amber-900">Ce qui est envoyé à l&apos;IA</h2>
          <p className="text-sm text-slate-700">
            Pour répondre, l&apos;agent envoie à un service d&apos;IA en ligne (Groq, ou Gemini en secours, offres gratuites) votre question, la structure de la base, 5 lignes d&apos;exemple et les résultats. N&apos;utilisez pas de données sensibles. Vos mots de passe ne sont jamais envoyés à l&apos;IA.
          </p>
          <label className="mt-1 flex items-center gap-2.5 text-sm font-medium">
            <input type="checkbox" checked={compris} onChange={(e) => setCompris(e.target.checked)} className="h-4 w-4 accent-[#0f766e]" />
            J&apos;ai compris
          </label>
        </section>

        <div aria-live="polite">
          {test && test.pour === empreinte && (
            <p role={test.ok ? "status" : "alert"} className={`rounded-md border p-3 text-sm ${test.ok ? "border-green-200 bg-green-50 text-green-900" : "border-red-200 bg-red-50 text-red-800"}`}>
              <strong>{test.ok ? "Connexion réussie : " : "Échec : "}</strong>
              {test.texte}
            </p>
          )}
          {erreur && <p role="alert" className="mt-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{erreur}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={!!enCours} onClick={() => envoyer("tester")} className="h-11 rounded-md border border-sarcelle bg-white px-4 text-sm font-semibold text-sarcelle-fonce hover:bg-teal-50 disabled:opacity-60">
            {enCours === "tester" ? "Test en cours…" : "Tester la connexion"}
          </button>
          <button type="submit" disabled={!testValide || !compris || !!enCours} className="h-11 rounded-md bg-sarcelle px-4 text-sm font-semibold text-white hover:bg-sarcelle-fonce disabled:cursor-not-allowed disabled:opacity-50">
            {enCours === "ajouter" ? "Enregistrement…" : "Enregistrer"}
          </button>
          <Link href="/mes-bases" className="flex h-11 items-center rounded-md px-3 text-sm font-medium text-slate-600 hover:bg-slate-100">Annuler</Link>
        </div>
        {(!testValide || !compris) && <p className="-mt-3 text-[13px] text-slate-500">« Enregistrer » s&apos;active quand le test de connexion a réussi et que vous avez coché « J&apos;ai compris ».</p>}
      </form>
    </div>
  );
}
