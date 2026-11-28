"use client";
// État partagé par tous les écrans : qui est connecté, ses bases, la base choisie, les questions restantes.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type BaseChoisie = {
  /** « paylagune », « pharmacie » (démos) ou « u:<identifiant> » (base de l'utilisateur). */
  cle: string;
  nom: string;
  type: "postgresql" | "mongodb";
  demo: boolean;
};

export const BASES_DEMO: BaseChoisie[] = [
  { cle: "paylagune", nom: "PayLagune", type: "postgresql", demo: true },
  { cle: "pharmacie", nom: "Pharmacie des Lagunes", type: "mongodb", demo: true },
];

type Moi = {
  connecte: boolean;
  email?: string;
  administrateur?: boolean;
  restantes: number;
  limite: number;
  bases: { id: string; nom: string; type: "postgresql" | "mongodb" }[];
};

type Etat = {
  moi: Moi | null;
  bases: BaseChoisie[];
  base: BaseChoisie;
  choisirBase: (cle: string) => void;
  rafraichir: () => Promise<void>;
  setRestantes: (n: number) => void;
  /** Change à chaque clic sur « Nouvelle conversation » : l'écran de l'agent se vide. */
  numeroConversation: number;
  nouvelleConversation: () => void;
};

const Contexte = createContext<Etat | null>(null);
const CLE_STOCKAGE = "pab_base";

export function EtatApp({ children }: { children: ReactNode }) {
  const [moi, setMoi] = useState<Moi | null>(null);
  const [cleBase, setCleBase] = useState("paylagune");

  const rafraichir = useCallback(async () => {
    const reponse = await fetch("/api/moi");
    if (reponse.ok) setMoi(await reponse.json());
  }, []);

  useEffect(() => {
    // Chargement initial (réponse du serveur) et base choisie la dernière fois (mémoire du navigateur)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCleBase(localStorage.getItem(CLE_STOCKAGE) ?? "paylagune");
    rafraichir();
  }, [rafraichir]);

  const bases: BaseChoisie[] = [
    ...BASES_DEMO,
    ...(moi?.bases ?? []).map((b) => ({ cle: `u:${b.id}`, nom: b.nom, type: b.type, demo: false })),
  ];
  const base = bases.find((b) => b.cle === cleBase) ?? BASES_DEMO[0];

  const choisirBase = (cle: string) => {
    setCleBase(cle);
    localStorage.setItem(CLE_STOCKAGE, cle);
  };
  const setRestantes = (n: number) => setMoi((avant) => (avant ? { ...avant, restantes: n } : avant));
  const [numeroConversation, setNumero] = useState(0);
  const nouvelleConversation = () => setNumero((n) => n + 1);

  return (
    <Contexte.Provider value={{ moi, bases, base, choisirBase, rafraichir, setRestantes, numeroConversation, nouvelleConversation }}>
      {children}
    </Contexte.Provider>
  );
}

export function useEtatApp(): Etat {
  const etat = useContext(Contexte);
  if (!etat) throw new Error("useEtatApp doit être utilisé à l'intérieur de <EtatApp>.");
  return etat;
}
