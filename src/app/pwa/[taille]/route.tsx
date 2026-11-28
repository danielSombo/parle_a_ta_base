// Icônes de la PWA (192 et 512 pixels), dessinées à partir du logo de la maquette.
import { ImageResponse } from "next/og";

export async function GET(_requete: Request, contexte: RouteContext<"/pwa/[taille]">) {
  const { taille } = await contexte.params;
  const cote = taille === "192" ? 192 : 512;
  const logo = Math.round(cote * 0.62);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0F766E" }}>
        <svg width={logo} height={logo} viewBox="0 0 32 32">
          <path d="M7 3h18a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H14l-6.2 5.2c-.5.4-1.3.1-1.3-.6V23A4 4 0 0 1 3 19V7a4 4 0 0 1 4-4z" fill="#FFFFFF" />
          <g fill="none" stroke="#0F766E" strokeWidth="1.7" strokeLinecap="round">
            <ellipse cx="16" cy="8.6" rx="5.6" ry="2" />
            <path d="M10.4 8.6v7.2c0 1.1 2.5 2 5.6 2s5.6-.9 5.6-2V8.6" />
            <path d="M10.4 12.2c0 1.1 2.5 2 5.6 2s5.6-.9 5.6-2" />
          </g>
        </svg>
      </div>
    ),
    { width: cote, height: cote },
  );
}
