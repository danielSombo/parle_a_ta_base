// Manifeste de la PWA : ce que le téléphone ou l'ordinateur utilise quand on installe l'application (F20).
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ParleÀTaBase",
    short_name: "ParleÀTaBase",
    description: "Posez une question en français à votre base de données : l'agent écrit et exécute la requête pour vous, en lecture seule.",
    lang: "fr",
    start_url: "/",
    display: "standalone",
    background_color: "#F8FAFC",
    theme_color: "#0F766E",
    icons: [
      { src: "/pwa/192", sizes: "192x192", type: "image/png" },
      { src: "/pwa/512", sizes: "512x512", type: "image/png" },
      { src: "/pwa/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
