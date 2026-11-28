// Graphique dessiné à la main en SVG (sans bibliothèque) à partir du résultat de la requête.
// Règle simple : une colonne de libellés + une colonne de nombres. Des barres pour comparer des catégories,
// une courbe quand les libellés sont des dates ou des mois (une évolution dans le temps).
import type { Resultat } from "./types";

const MOIS = /^(\d{4}-\d{2}(-\d{2})?|janv|févr|mars|avr|mai|juin|juil|août|sept|oct|nov|déc)/i;
const NOMBRE = /^-?\d+([.,]\d+)?$/;

export function enNombre(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && NOMBRE.test(v.trim())) return Number(v.trim().replace(",", "."));
  return null;
}

export const formatNombre = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const formatCourt = (n: number) => n.toLocaleString("fr-FR", { notation: "compact", maximumFractionDigits: 1 });

const DATE_ISO = /^(\d{4}-\d{2}-\d{2})(T00:00:00(\.000)?(Z|[+-]00(:?00)?)?)?$/;
/** Une date renvoyée par la base (« 2026-06-01T00:00:00.000Z ») devient « 01/06/2026 ». */
export function formatValeur(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string" && DATE_ISO.test(v)) return new Date(`${v.slice(0, 10)}T00:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC" });
  return typeof v === "object" ? JSON.stringify(v) : String(v);
}
/** Si toutes les dates tombent le 1er du mois, on affiche le mois : « juin 2026 ». */
function libellesDeMois(libelles: string[]) {
  if (!libelles.every((l) => DATE_ISO.test(l) && l.slice(8, 10) === "01")) return null;
  return libelles.map((l) => new Date(`${l.slice(0, 10)}T00:00:00Z`).toLocaleDateString("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" }));
}

/** Choisit les colonnes à dessiner, ou null si le résultat ne se prête pas à un graphique. */
export function analyserGraphique(r: Resultat) {
  if (r.lignes.length < 2 || r.lignes.length > 24 || r.colonnes.length < 2) return null;
  const numerique = (c: string) => r.lignes.every((l) => enNombre(l[c]) !== null);
  const valeur = [...r.colonnes].reverse().find(numerique);
  const libelle = r.colonnes.find((c) => c !== valeur && !numerique(c)) ?? r.colonnes.find((c) => c !== valeur);
  if (!valeur || !libelle) return null;
  const bruts = r.lignes.map((l) => String(l[libelle] ?? ""));
  const mois = libellesDeMois(bruts);
  const points = r.lignes.map((l, i) => ({ libelle: mois?.[i] ?? (formatValeur(l[libelle]) || "(vide)"), valeur: enNombre(l[valeur]) ?? 0 }));
  const temps = !!mois || /mois|date|annee|année|jour|periode|période|semaine/i.test(libelle) || bruts.every((b) => MOIS.test(b));
  return { libelle, valeur, points, sorte: temps ? ("courbe" as const) : ("barres" as const) };
}

const joli = (nom: string) => nom.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function Graphique({ resultat }: { resultat: Resultat }) {
  const g = analyserGraphique(resultat);
  if (!g) return null;
  const max = Math.max(...g.points.map((p) => p.valeur), 0) || 1;
  const titre = `${joli(g.valeur)} par ${joli(g.libelle).toLowerCase()}`;

  if (g.sorte === "barres") {
    const tries = [...g.points].sort((a, b) => b.valeur - a.valeur);
    return (
      <figure className="flex flex-col gap-3">
        <figcaption className="text-sm font-semibold">{titre}</figcaption>
        <ul className="flex flex-col gap-1.5" aria-label={titre}>
          {tries.map((p, i) => (
            <li key={i} className="grid grid-cols-[minmax(80px,140px)_1fr_auto] items-center gap-3 text-[13px]">
              <span className="truncate text-slate-700" title={p.libelle}>{p.libelle}</span>
              <span className="h-5 rounded-sm bg-slate-100">
                <span className="block h-full rounded-sm bg-sarcelle" style={{ width: `${Math.max((p.valeur / max) * 100, p.valeur > 0 ? 1 : 0)}%` }} />
              </span>
              <span className="min-w-12 text-right font-mono text-xs tabular-nums text-slate-700">{formatNombre(p.valeur)}</span>
            </li>
          ))}
        </ul>
      </figure>
    );
  }

  // Courbe : 600 x 220 unités, marges pour les étiquettes
  const L = 600, H = 220, mg = 56, mb = 28, mh = 16;
  const x = (i: number) => mg + (i * (L - mg - 12)) / Math.max(g.points.length - 1, 1);
  const y = (v: number) => mh + (1 - v / max) * (H - mh - mb);
  const trace = g.points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.valeur)}`).join(" ");
  const pas = Math.ceil(g.points.length / 8);
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="text-sm font-semibold">{titre}</figcaption>
      <svg viewBox={`0 0 ${L} ${H}`} className="h-auto w-full" role="img" aria-label={`${titre} : ${g.points.map((p) => `${p.libelle} ${formatNombre(p.valeur)}`).join(", ")}`}>
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={mg} x2={L - 32} y1={y(max * t)} y2={y(max * t)} stroke="#E2E8F0" />
            <text x={mg - 6} y={y(max * t) + 4} textAnchor="end" fontSize="11" fill="#64748B">{formatCourt(max * t)}</text>
          </g>
        ))}
        <path d={trace} fill="none" stroke="#0F766E" strokeWidth="2.5" strokeLinejoin="round" />
        {g.points.map((p, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.valeur)} r="3.5" fill="#0F766E"><title>{`${p.libelle} : ${formatNombre(p.valeur)}`}</title></circle>
            {i % pas === 0 && <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#64748B">{p.libelle.slice(0, 10)}</text>}
          </g>
        ))}
      </svg>
    </figure>
  );
}
