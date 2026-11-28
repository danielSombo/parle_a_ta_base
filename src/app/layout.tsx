import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { EnregistrementPwa } from "@/components/enregistrement-pwa";
import "./globals.css";

// Inter pour le texte, JetBrains Mono pour les requêtes (identité de la maquette)
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ParleÀTaBase",
  description: "Posez une question en français à votre base de données : l'agent écrit et exécute la requête pour vous, en lecture seule.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <EnregistrementPwa />
      </body>
    </html>
  );
}
