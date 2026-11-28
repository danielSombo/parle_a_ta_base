// Page affichée par le service worker quand il n'y a pas d'Internet (maquette, écran 18).
import { Logo } from "@/components/icones";

export default function HorsLigne() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-slate-50 p-8 text-center">
      <Logo taille={44} />
      <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m2 2 20 20" />
        <path d="M5.78 5.78A7 7 0 0 0 7 19h10a5 5 0 0 0 2.24-.53" />
        <path d="M21.5 15.5A5 5 0 0 0 17.5 10h-1.26a8 8 0 0 0-5.4-5.63" />
      </svg>
      <h1 className="text-2xl font-bold">Vous êtes hors connexion</h1>
      <p className="max-w-sm text-slate-600">
        L&apos;agent a besoin d&apos;Internet pour lire la base et vous répondre. Vos conversations réapparaîtront dès le retour de la connexion.
      </p>
      {/* Vrai lien voulu : il recharge toute la page pour retenter le réseau (Link ne le ferait pas) */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="flex h-11 items-center rounded-md bg-sarcelle px-5 font-semibold text-white">Réessayer</a>
    </main>
  );
}
