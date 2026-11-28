// Icônes de l'interface (traits simples, comme dans la maquette). Décoratives : cachées aux lecteurs d'écran.
type P = { taille?: number; className?: string };
const trait = { fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function Logo({ taille = 30 }: P) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M7 3h18a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H14l-6.2 5.2c-.5.4-1.3.1-1.3-.6V23A4 4 0 0 1 3 19V7a4 4 0 0 1 4-4z" fill="#0F766E" />
      <g fill="none" stroke="#FFFFFF" strokeWidth="1.7" strokeLinecap="round">
        <ellipse cx="16" cy="8.6" rx="5.6" ry="2" />
        <path d="M10.4 8.6v7.2c0 1.1 2.5 2 5.6 2s5.6-.9 5.6-2V8.6" />
        <path d="M10.4 12.2c0 1.1 2.5 2 5.6 2s5.6-.9 5.6-2" />
      </g>
    </svg>
  );
}

export function IconeBase({ taille = 18, className }: P) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait} className={className} aria-hidden="true">
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5v14a9 3 0 0 0 18 0V5" />
      <path d="M3 12a9 3 0 0 0 18 0" />
    </svg>
  );
}

export function IconePlus({ taille = 18, className }: P) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait} strokeWidth={2} className={className} aria-hidden="true">
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  );
}

export function IconeBouclier({ taille = 14, className }: P) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait} className={className} aria-hidden="true">
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function IconeCadenas({ taille = 16, className }: P) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait} className={className} aria-hidden="true">
      <rect width="18" height="11" x="3" y="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export function IconeTableauDeBord({ taille = 17, className }: P) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait} className={className} aria-hidden="true">
      <rect width="7" height="9" x="3" y="3" rx="1" />
      <rect width="7" height="5" x="14" y="3" rx="1" />
      <rect width="7" height="9" x="14" y="12" rx="1" />
      <rect width="7" height="5" x="3" y="16" rx="1" />
    </svg>
  );
}

export function IconeComptes({ taille = 17, className }: P) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait} className={className} aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

export function IconeMenu({ taille = 22, className }: P) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait} strokeWidth={2} className={className} aria-hidden="true">
      <path d="M4 6h16" />
      <path d="M4 12h16" />
      <path d="M4 18h16" />
    </svg>
  );
}

export function IconeFermer({ taille = 22, className }: P) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait} strokeWidth={2} className={className} aria-hidden="true">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

export function IconeCoche({ taille = 16, className }: P) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait} strokeWidth={2.25} className={className} aria-hidden="true">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

export function IconeSelecteur({ taille = 16, className }: P) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait} className={className} aria-hidden="true">
      <path d="m7 15 5 5 5-5" />
      <path d="m7 9 5-5 5 5" />
    </svg>
  );
}
