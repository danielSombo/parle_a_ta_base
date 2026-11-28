"use client";
// Barre latérale (maquette « Composant · Barre latérale ») : logo, nouvelle conversation, bases, administration,
// sélecteur de base, encart visiteur, compte, conditions d'utilisation.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { supabaseNavigateur } from "@/lib/supabase/navigateur";
import { useEtatApp } from "./etat-app";
import { IconeBase, IconeBouclier, IconeCadenas, IconeCoche, IconeComptes, IconePlus, IconeSelecteur, IconeTableauDeBord, Logo } from "./icones";

const titre = "px-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500";

function LienMenu({ href, icone, texte, nombre }: { href: string; icone: React.ReactNode; texte: string; nombre?: number }) {
  const actif = usePathname() === href;
  return (
    <Link
      href={href}
      aria-current={actif ? "page" : undefined}
      className={`flex h-11 items-center gap-2.5 rounded-md px-3 text-sm font-medium hover:bg-slate-100 ${actif ? "bg-teal-50 text-sarcelle-fonce" : "text-slate-900"}`}
    >
      {icone}
      {texte}
      {nombre !== undefined && <span className="ml-auto text-xs text-slate-500">{nombre}</span>}
    </Link>
  );
}

function SousTitreBase({ demo, type }: { demo: boolean; type: string }) {
  const nomType = type === "mongodb" ? "MongoDB" : "PostgreSQL";
  return demo ? (
    <span className="text-xs text-slate-500">Base de démonstration · {nomType}</span>
  ) : (
    <span className="flex items-center gap-1.5 text-xs text-slate-500">
      <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-green-700" />
      {nomType} · Connectée
    </span>
  );
}

export function BarreLaterale({ fermer }: { fermer?: () => void }) {
  const { moi, bases, base, choisirBase, rafraichir, nouvelleConversation } = useEtatApp();
  const routeur = useRouter();
  const [ouvert, setOuvert] = useState(false);
  const connecte = !!moi?.connecte;

  async function deconnecter() {
    await supabaseNavigateur().auth.signOut();
    choisirBase("paylagune");
    await rafraichir();
    routeur.push("/");
    routeur.refresh();
  }

  return (
    <div className="flex h-full flex-col gap-6 bg-white px-4 pb-4 pt-5 text-slate-900">
      <Link href="/" onClick={fermer} className="flex items-center gap-2.5 px-1.5 py-1" aria-label="ParleÀTaBase, retour à l'accueil">
        <Logo />
        <span className="text-lg font-bold tracking-tight">
          Parle<span className="text-sarcelle">À</span>TaBase
        </span>
      </Link>

      <div className="flex flex-col gap-1.5">
        <Link
          href="/"
          onClick={() => {
            nouvelleConversation();
            fermer?.();
          }}
          className="flex h-11 items-center justify-center gap-2 rounded-md bg-sarcelle text-sm font-semibold text-white hover:bg-sarcelle-fonce"
        >
          <IconePlus />
          Nouvelle conversation
        </Link>
        {connecte && <LienMenu href="/mes-bases" icone={<IconeBase taille={17} />} texte="Mes bases" nombre={moi?.bases.length} />}
      </div>

      {moi?.administrateur && (
        <nav aria-labelledby="sb-adm" className="flex flex-col gap-1">
          <h2 id="sb-adm" className={`${titre} mb-1`}>Administration</h2>
          <LienMenu href="/admin" icone={<IconeTableauDeBord />} texte="Tableau de bord" />
          <LienMenu href="/admin/comptes" icone={<IconeComptes />} texte="Comptes" />
        </nav>
      )}

      <section aria-labelledby="sb-base" className="flex flex-col gap-2">
        <h2 id="sb-base" className={titre}>Base interrogée</h2>
        <div className="relative">
          <button
            type="button"
            onClick={() => setOuvert(!ouvert)}
            aria-haspopup="listbox"
            aria-expanded={ouvert}
            aria-label={`Changer de base. Base actuelle : ${base.nom}`}
            className={`flex w-full items-center gap-2.5 rounded-lg border bg-white p-2.5 text-left hover:bg-slate-50 ${ouvert ? "border-sarcelle" : "border-slate-200"}`}
          >
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-md bg-teal-50 text-sarcelle">
              <IconeBase />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-sm font-semibold">{base.nom}</span>
              <SousTitreBase demo={base.demo} type={base.type} />
            </span>
            <IconeSelecteur className="text-slate-500" />
          </button>
          {ouvert && (
            <div className="absolute inset-x-0 top-[calc(100%+6px)] z-30 rounded-lg border border-slate-200 bg-white p-1.5 shadow-xl">
              <p className="px-2 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Choisir une base</p>
              <ul role="listbox" aria-label="Bases disponibles" className="flex flex-col gap-0.5">
                {bases.map((b) => (
                  <li key={b.cle} role="option" aria-selected={b.cle === base.cle}>
                    <button
                      type="button"
                      onClick={() => {
                        choisirBase(b.cle);
                        setOuvert(false);
                        nouvelleConversation();
                        fermer?.();
                        routeur.push("/");
                      }}
                      className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-slate-100"
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-[13px] font-semibold">{b.nom}</span>
                        <SousTitreBase demo={b.demo} type={b.type} />
                      </span>
                      {b.cle === base.cle && <IconeCoche className="text-sarcelle" />}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="mt-1.5 border-t border-slate-100 pt-1.5">
                {connecte ? (
                  <Link href="/mes-bases/ajouter" onClick={fermer} className="flex min-h-10 items-center gap-2 rounded-md px-2 text-[13px] font-medium text-sarcelle hover:bg-slate-100">
                    <IconePlus taille={16} />
                    Ajouter une base
                  </Link>
                ) : (
                  <Link href="/inscription" onClick={fermer} className="flex min-h-10 items-center gap-2 rounded-md px-2 text-[13px] font-medium text-sarcelle hover:bg-slate-100">
                    <IconeCadenas />
                    Créer un compte pour ajouter vos bases
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
        <p className="flex items-center gap-1.5 px-1.5 text-xs text-green-700">
          <IconeBouclier />
          Accès en lecture seule
        </p>
      </section>

      {!connecte && (
        <section aria-labelledby="sb-vos" className="flex flex-col gap-2">
          <h2 id="sb-vos" className={titre}>Vos bases</h2>
          <div className="flex items-start gap-2.5 rounded-lg border border-dashed border-slate-300 p-3">
            <IconeCadenas className="mt-0.5 flex-none text-slate-500" />
            <p className="text-[13px] leading-snug text-slate-500">Avec un compte gratuit, connectez vos bases PostgreSQL ou MongoDB.</p>
          </div>
        </section>
      )}

      <Link href="/conditions" onClick={fermer} className="self-start px-1.5 text-xs text-slate-500 underline-offset-2 hover:underline">
        Conditions d&apos;utilisation
      </Link>

      <div className="mt-auto flex flex-col gap-2 border-t border-slate-200 pt-4">
        {connecte ? (
          <>
            <p className="truncate px-1.5 text-sm">
              <span className="block text-xs text-slate-500">Connecté</span>
              {moi?.email}
            </p>
            <button type="button" onClick={deconnecter} className="h-11 rounded-md border border-slate-200 text-sm font-medium hover:bg-slate-50">
              Se déconnecter
            </button>
          </>
        ) : (
          <>
            <p className="mb-1 text-[13px] leading-snug text-slate-500">Compte gratuit : 30 questions par jour et vos propres bases.</p>
            <Link href="/inscription" onClick={fermer} className="flex h-11 items-center justify-center rounded-md border border-teal-200 bg-teal-50 text-sm font-semibold text-sarcelle-fonce hover:bg-teal-100">
              Créer un compte
            </Link>
            <Link href="/connexion" onClick={fermer} className="flex h-11 items-center justify-center rounded-md border border-slate-200 bg-white text-sm font-medium hover:bg-slate-50">
              Se connecter
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
