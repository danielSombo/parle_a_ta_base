"use client";
// Petits éléments communs aux pages de compte (pages simples : les écrans finaux viendront plus tard).
import type { ReactNode } from "react";

export function Cadre({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md flex flex-col gap-5 rounded-lg border border-slate-200 bg-white p-6">
        <h1 className="text-2xl font-bold text-sarcelle">{titre}</h1>
        {children}
      </div>
    </main>
  );
}

export function Champ(props: {
  id: string;
  libelle: string;
  type?: string;
  valeur: string;
  onChange: (valeur: string) => void;
  autoComplete?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={props.id} className="text-sm font-medium">
        {props.libelle}
      </label>
      <input
        id={props.id}
        type={props.type ?? "text"}
        value={props.valeur}
        autoComplete={props.autoComplete}
        onChange={(e) => props.onChange(e.target.value)}
        className="h-11 rounded-md border border-slate-400 px-3"
        required
      />
    </div>
  );
}

export function Bouton({ enCours, children }: { enCours: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={enCours} className="h-11 rounded-md bg-sarcelle font-semibold text-white disabled:opacity-50">
      {enCours ? "Un instant…" : children}
    </button>
  );
}

export function Message({ texte, erreur }: { texte: string; erreur?: boolean }) {
  if (!texte) return null;
  return (
    <p role={erreur ? "alert" : "status"} className={`text-sm ${erreur ? "text-red-700" : "text-green-800"}`}>
      {texte}
    </p>
  );
}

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
  if (/rate limit|too many/i.test(message)) return "Trop de demandes pour le moment. Réessayez dans quelques minutes.";
  return "Une erreur est survenue. Réessayez.";
}
