// Format commun à tous les fournisseurs d'IA (Groq, Gemini) : la boucle de l'agent n'utilise que ces types.

/** Un outil que l'agent a le droit de demander (function calling). */
export type OutilDeclare = {
  nom: string;
  description: string;
  /** Paramètres de l'outil en JSON Schema. */
  parametres: Record<string, unknown>;
};

/** Un appel d'outil demandé par l'IA : le serveur l'exécute, jamais l'IA. */
export type AppelOutil = {
  id?: string;
  nom: string;
  arguments: Record<string, unknown>;
};

/** Un message de la conversation, dans un format indépendant du fournisseur. */
export type Message =
  | { role: "utilisateur"; texte: string }
  | {
      role: "modele";
      texte: string;
      appels: AppelOutil[];
      /** Réponse brute du fournisseur, à renvoyer telle quelle (Gemini : signatures de réflexion). */
      brut?: unknown;
      fournisseur?: string;
    }
  | { role: "resultats"; resultats: { appel: AppelOutil; resultat: unknown }[] };

/** Ce que l'IA renvoie à chaque tour de la boucle. */
export type TourIA = {
  texte: string;
  appels: AppelOutil[];
  messageModele: Message;
  /** Le modèle qui a répondu (« groq:… » ou « gemini:… »), réutilisé pour toute la question. */
  modele: string;
};

export type ParametresTour = {
  instructions: string;
  historique: Message[];
  outils: OutilDeclare[];
};

/** Erreur claire, pour afficher un message compréhensible (ENF14). */
export class ErreurIA extends Error {
  constructor(
    public readonly sorte: "configuration" | "cle" | "quota" | "service",
    message: string,
  ) {
    super(message);
    this.name = "ErreurIA";
  }
}

/** Erreur HTTP d'un fournisseur (code de statut gardé pour décider du secours). */
export class ErreurFournisseur extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ErreurFournisseur";
  }
}
