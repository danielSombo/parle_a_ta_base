// Ce que l'écran de l'agent reçoit du serveur (flux NDJSON de /api/question).
export type Resultat = { colonnes: string[]; lignes: Record<string, unknown>[]; tronque: boolean };

export type EtapeRecue = { sorte: "outil" | "requete" | "refus" | "erreur" | "reponse"; message: string; requete?: string; echecRequete?: boolean };

export type Fin = {
  statut: "reussie" | "echec" | "refusee";
  reponse: string;
  requete?: string;
  resultat?: Resultat;
  dureeMs: number;
  restantes: number;
  idJournal: number;
  conversation: unknown[];
};

/** Un échange de la conversation : la question, les étapes en direct, puis la fin (ou une erreur). */
export type Echange = {
  question: string;
  heure: Date;
  etapes: EtapeRecue[];
  fin?: Fin;
  erreur?: string;
  arrete?: boolean;
};
