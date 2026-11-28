"use client";
// Coquille commune des écrans de l'application : barre latérale (menu repliable sur téléphone) et en-tête
// avec la base interrogée et le compteur de questions du jour.
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { BarreLaterale } from "./barre-laterale";
import { useEtatApp } from "./etat-app";
import { IconeBase, IconeFermer, IconeMenu, IconePlus, Logo } from "./icones";

function Compteur() {
  const { moi } = useEtatApp();
  if (!moi) return <span className="text-[13px] text-slate-500">…</span>;
  const pluriel = moi.restantes > 1 ? "s" : "";
  return (
    <p role="status" className="flex items-center gap-2.5 text-[13px]">
      {!moi.connecte && (
        <span aria-hidden="true" className="flex gap-1">
          {Array.from({ length: moi.limite }, (_, i) => (
            <span key={i} className={`h-2 w-2 rounded-full ${i < moi.restantes ? "bg-sarcelle" : "bg-slate-200"}`} />
          ))}
        </span>
      )}
      <span>
        <strong className="font-semibold">
          {moi.restantes} question{pluriel}
        </strong>{" "}
        restante{pluriel} aujourd&apos;hui
      </span>
    </p>
  );
}

function EnTete({ ouvrirMenu, replie, basculer }: { ouvrirMenu: () => void; replie: boolean; basculer: () => void }) {
  const { base } = useEtatApp();
  return (
    <header className="flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 md:px-8">
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <button type="button" onClick={ouvrirMenu} aria-label="Ouvrir le menu" className="-ml-1 flex h-11 w-11 items-center justify-center rounded-md hover:bg-slate-100 md:hidden">
          <IconeMenu />
        </button>
        {/* Tablette et ordinateur : replier la barre latérale pour donner plus de place à la réponse */}
        <button
          type="button"
          onClick={basculer}
          aria-label={replie ? "Déplier le menu" : "Replier le menu"}
          aria-expanded={!replie}
          className="-ml-3 hidden h-11 w-11 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 md:flex"
        >
          <IconeMenu />
        </button>
        <IconeBase className="text-sarcelle" />
        <span className="text-[15px] font-semibold">{base.nom}</span>
        {base.demo ? (
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
            Base de démonstration, données fictives
          </span>
        ) : (
          <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
            {base.type === "mongodb" ? "MongoDB" : "PostgreSQL"} · lecture seule
          </span>
        )}
      </div>
      <Compteur />
    </header>
  );
}

/** Barre repliée (maquette « Tablette, barre repliée ») : le logo et « Nouvelle conversation » seulement. */
function BarreRepliee() {
  const { nouvelleConversation } = useEtatApp();
  return (
    <div className="flex h-full flex-col items-center gap-2 bg-white py-5">
      <Link href="/" aria-label="ParleÀTaBase, retour à l'accueil" className="flex h-11 w-11 items-center justify-center">
        <Logo />
      </Link>
      <Link href="/" onClick={nouvelleConversation} aria-label="Nouvelle conversation" className="flex h-11 w-11 items-center justify-center rounded-md bg-sarcelle text-white hover:bg-sarcelle-fonce">
        <IconePlus />
      </Link>
    </div>
  );
}

export function Coquille({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const [replie, setReplie] = useState(false);
  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside aria-label="Navigation" className={`hidden flex-none border-r border-slate-200 md:block ${replie ? "w-16" : "w-[264px] lg:w-[280px]"}`}>
        <div className="sticky top-0 h-screen overflow-y-auto">{replie ? <BarreRepliee /> : <BarreLaterale />}</div>
      </aside>

      {menu && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="relative h-full w-[300px] max-w-[85%] overflow-y-auto bg-white shadow-xl">
            <button type="button" onClick={() => setMenu(false)} aria-label="Fermer le menu" className="absolute right-2 top-3 flex h-11 w-11 items-center justify-center rounded-md hover:bg-slate-100">
              <IconeFermer />
            </button>
            <BarreLaterale fermer={() => setMenu(false)} />
          </div>
          <button type="button" aria-label="Fermer le menu" onClick={() => setMenu(false)} className="flex-1 bg-slate-900/45" />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <EnTete ouvrirMenu={() => setMenu(true)} replie={replie} basculer={() => setReplie(!replie)} />
        <main className="flex flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}
