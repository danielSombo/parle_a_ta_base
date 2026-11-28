"use client";
// Enregistre le service worker, seulement en production (en développement, il gênerait le rechargement automatique).
import { useEffect } from "react";

export function EnregistrementPwa() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
  }, []);
  return null;
}
