"use client";
// Éléments communs aux écrans de compte (maquette : Inscription, Connexion, Mot de passe oublié, Vérification).
// Écran partagé en deux : à gauche les avantages du compte, à droite le formulaire.
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { IconeBase, IconeCoche, Logo } from "@/components/icones";

function Pastille({ children }: { children: ReactNode }) {
  return <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full border border-teal-200 bg-white text-sarcelle">{children}</span>;
}

const AVANTAGES = [
  { titre: "30 questions par jour", texte: "Au lieu de 5 sans compte.", icone: <span className="text-sm font-bold">30</span> },
  { titre: "Vos propres bases PostgreSQL et MongoDB", texte: "Interrogées en lecture seule.", icone: <IconeBase taille={17} /> },
  { titre: "Vos questions de suivi", texte: "L'agent garde le contexte de la conversation.", icone: <span className="text-base font-bold">…</span> },
];

export function Marque({ taille = "text-xl" }: { taille?: string }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 self-start" aria-label="ParleÀTaBase, retour à l'accueil">
      <Logo />
      <span className={`${taille} font-bold tracking-tight`}>
        Parle<span className="text-sarcelle">À</span>TaBase
      </span>
    </Link>
  );
}

export function Cadre({ accroche, titre, sousTitre, children }: { accroche: string; titre: string; sousTitre?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-wrap content-start bg-white text-slate-900 lg:content-stretch">
      <aside className="flex flex-[1_1_480px] flex-col justify-between gap-12 border-b border-teal-100 bg-teal-50 px-6 py-8 sm:px-14 sm:py-12 lg:border-b-0 lg:border-r">
        <Marque />
        <div className="hidden max-w-[460px] flex-col gap-7 sm:flex">
          <p className="text-[28px] font-bold leading-tight tracking-tight">{accroche}</p>
          <ul className="flex flex-col gap-[18px]">
            {AVANTAGES.map((a) => (
              <li key={a.titre} className="flex items-start gap-3.5">
                <Pastille>{a.icone}</Pastille>
                <span className="flex flex-col gap-0.5 pt-0.5">
                  <span className="font-semibold">{a.titre}</span>
                  <span className="text-sm text-slate-700">{a.texte}</span>
                </span>
              </li>
            ))}
            <li className="flex items-start gap-3.5">
              <Pastille><IconeCoche /></Pastille>
              <span className="flex flex-col gap-0.5 pt-0.5">
                <span className="font-semibold">Gratuit</span>
                <span className="text-sm text-slate-700">
                  Pas encore prêt ? <Link href="/" className="font-medium text-sarcelle underline-offset-2 hover:underline">Continuer avec la base de démonstration</Link>
                </span>
              </span>
            </li>
          </ul>
        </div>
        <span className="hidden sm:block" />
      </aside>
      <main className="flex flex-[1_1_520px] items-center justify-center bg-white px-6 py-10 sm:px-8 sm:py-12">
        <div className="flex w-full max-w-[400px] flex-col gap-6">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[26px] font-bold leading-tight tracking-tight">{titre}</h1>
            {sousTitre && <p className="text-[15px] text-slate-500">{sousTitre}</p>}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

const champ = "h-11 w-full rounded-md border border-[#8391A5] bg-white px-3 text-[15px] outline-none focus:border-sarcelle focus:ring-2 focus:ring-teal-100";

export function Champ(props: { id: string; libelle: string; type?: string; valeur: string; onChange: (valeur: string) => void; autoComplete?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={props.id} className="text-sm font-medium">{props.libelle}</label>
      <input id={props.id} type={props.type ?? "text"} value={props.valeur} autoComplete={props.autoComplete} onChange={(e) => props.onChange(e.target.value)} className={champ} required />
    </div>
  );
}

/** Champ de mot de passe avec le bouton « afficher / masquer » (l'œil) et, au besoin, les règles cochées en direct. */
export function ChampMotDePasse(props: { id: string; libelle: string; valeur: string; onChange: (valeur: string) => void; autoComplete: string; regles?: boolean }) {
  const [visible, setVisible] = useState(false);
  const regles = [
    { texte: "8 caractères au moins", ok: props.valeur.length >= 8 },
    { texte: "Une lettre", ok: /[A-Za-zÀ-ÿ]/.test(props.valeur) },
    { texte: "Un chiffre", ok: /\d/.test(props.valeur) },
  ];
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={props.id} className="text-sm font-medium">{props.libelle}</label>
      <div className="relative flex">
        <input
          id={props.id}
          type={visible ? "text" : "password"}
          value={props.valeur}
          autoComplete={props.autoComplete}
          onChange={(e) => props.onChange(e.target.value)}
          className={`${champ} pr-12`}
          aria-describedby={props.regles ? `${props.id}-regles` : undefined}
          required
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          aria-pressed={visible}
          className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-slate-500 hover:text-slate-900"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {visible && <path d="m3 3 18 18" />}
          </svg>
        </button>
      </div>
      {props.regles && (
        <ul id={`${props.id}-regles`} className="mt-1 flex flex-col gap-1.5">
          {regles.map((r) => (
            <li key={r.texte} className={`flex items-center gap-2 text-[13px] ${r.ok ? "text-green-700" : "text-slate-500"}`}>
              {r.ok ? <IconeCoche taille={14} /> : <span aria-hidden="true" className="mx-[3px] h-2 w-2 rounded-full border border-slate-400" />}
              {r.texte}
              <span className="sr-only">{r.ok ? " : respecté" : " : pas encore"}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Bouton({ enCours, actif = true, children }: { enCours: boolean; actif?: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={enCours || !actif} className="h-11 rounded-md bg-sarcelle font-semibold text-white hover:bg-sarcelle-fonce disabled:cursor-not-allowed disabled:opacity-50">
      {enCours ? "Un instant…" : children}
    </button>
  );
}

export function Message({ texte, erreur }: { texte: string; erreur?: boolean }) {
  if (!texte) return null;
  return (
    <p role={erreur ? "alert" : "status"} className={`rounded-md border p-3 text-sm ${erreur ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"}`}>
      {texte}
    </p>
  );
}

export const lien = "font-medium text-sarcelle underline-offset-2 hover:underline";

/** Règle du mot de passe (maquette) : 8 caractères au moins, au moins une lettre et un chiffre. */
export function erreurMotDePasse(motDePasse: string): string {
  if (motDePasse.length < 8) return "Le mot de passe doit faire au moins 8 caractères.";
  if (!/[A-Za-zÀ-ÿ]/.test(motDePasse) || !/\d/.test(motDePasse)) return "Le mot de passe doit contenir une lettre et un chiffre.";
  return "";
}

/** Traduit les messages d'erreur courants de Supabase Auth. */
export function traduireErreurAuth(message: string): string {
  if (/invalid login credentials/i.test(message)) return "Adresse e-mail ou mot de passe incorrect.";
  if (/email not confirmed/i.test(message)) return "Confirmez d'abord votre adresse e-mail avec le lien reçu.";
  if (/already registered|already been registered/i.test(message)) return "Un compte existe déjà avec cette adresse.";
  if (/rate limit|too many|security purposes/i.test(message)) return "Trop de demandes pour le moment. Réessayez dans quelques minutes.";
  if (/same.*password|different from the old/i.test(message)) return "Choisissez un mot de passe différent de l'ancien.";
  return "Une erreur est survenue. Réessayez.";
}
