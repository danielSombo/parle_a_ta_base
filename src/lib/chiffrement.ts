// Chiffrement des mots de passe des bases connectées (ENF5), avec le module crypto de Node.js.
// AES-256-GCM : chiffrement standard ; « GCM » ajoute une étiquette qui détecte toute modification du texte chiffré.
// La clé (32 octets) reste sur le serveur, dans la variable CHIFFREMENT_CLE.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function cle(): Buffer {
  const valeur = Buffer.from(process.env.CHIFFREMENT_CLE ?? "", "base64");
  if (valeur.length !== 32) throw new Error("CHIFFREMENT_CLE doit contenir 32 octets encodés en base64.");
  return valeur;
}

/** Renvoie « v1:vecteur:étiquette:texte chiffré » (en base64). Un nouveau vecteur au hasard à chaque fois. */
export function chiffrer(texte: string): string {
  const vecteur = randomBytes(12);
  const chiffreur = createCipheriv("aes-256-gcm", cle(), vecteur);
  const chiffre = Buffer.concat([chiffreur.update(texte, "utf8"), chiffreur.final()]);
  return ["v1", vecteur.toString("base64"), chiffreur.getAuthTag().toString("base64"), chiffre.toString("base64")].join(":");
}

export function dechiffrer(enregistre: string): string {
  const [version, vecteur, etiquette, chiffre] = enregistre.split(":");
  if (version !== "v1" || !vecteur || !etiquette || !chiffre) throw new Error("Format chiffré inconnu.");
  const dechiffreur = createDecipheriv("aes-256-gcm", cle(), Buffer.from(vecteur, "base64"));
  dechiffreur.setAuthTag(Buffer.from(etiquette, "base64"));
  return Buffer.concat([dechiffreur.update(Buffer.from(chiffre, "base64")), dechiffreur.final()]).toString("utf8");
}
