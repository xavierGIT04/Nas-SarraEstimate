import { Injectable, signal } from '@angular/core';

const CLE = 'nassara.agent';

/** Identité de l'agent : simple nom saisi, envoyé en en-tête X-Utilisateur (aucune authentification pour l'instant). */
@Injectable({ providedIn: 'root' })
export class IdentiteService {
  readonly nom = signal<string | null>(this.lire());

  definir(nom: string): void {
    const propre = nom.trim();
    this.nom.set(propre || null);
    try {
      if (propre) localStorage.setItem(CLE, propre);
      else localStorage.removeItem(CLE);
    } catch { /* stockage indisponible : l'identité reste en mémoire */ }
  }

  private lire(): string | null {
    try { return localStorage.getItem(CLE); } catch { return null; }
  }
}
