import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { formaterNombre, formaterXof, libelle } from '../../core/format';

type Entree = { cle: string; valeur: unknown };
const ARGENT = /(montant|prix|valeur|loyer|total|cout|coût)/i;
const RATIO = /(taux|marge|coefficient|confiance|facteur|part|ecart|écart|vetuste|vétusté|dispersion|variation|poids|produit)/i;
const DATE = /^\d{4}-\d{2}-\d{2}/;

/** Présentation lisible d'un JSON libre (objet, tableau, scalaire) : ne suppose aucune structure précise. */
@Component({
  selector: 'app-detail-viewer',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (tableau(); as t) {
      <div class="table-defilante"><table class="t">
        <thead><tr>@for (c of t.colonnes; track c) { <th>{{ lib(c) }}</th> }</tr></thead>
        <tbody>@for (l of t.lignes; track $index) { <tr>@for (c of t.colonnes; track c) {
          <td [class.montant]="estNombre(l[c])">
            @if (estUrl(c, l[c])) { <a [href]="'' + l[c]" target="_blank" rel="noopener noreferrer" aria-label="Ouvrir l’annonce"><mat-icon>open_in_new</mat-icon></a> }
            @else { {{ texte(c, l[c]) }} }
          </td> }</tr> }</tbody></table></div>
    } @else if (liste(); as l) {
      <div class="ligne">@for (v of l; track $index) { <span class="puce">{{ texte('', v) }}</span> }</div>
    } @else if (entrees(); as es) {
      @if (scalaires().length) {
        <dl class="kv">@for (e of scalaires(); track e.cle) { <div><dt>{{ lib(e.cle) }}</dt><dd [class.montant]="estNombre(e.valeur)">{{ texte(e.cle, e.valeur) }}</dd></div> }</dl>
      }
      @for (e of imbriques(); track e.cle) {
        @if (profondeur() < 6) {
          <section class="sous"><h4>{{ lib(e.cle) }}</h4><app-detail-viewer [valeur]="e.valeur" [profondeur]="profondeur() + 1" /></section>
        }
      }
    } @else {
      <span>{{ texte('', valeur()) }}</span>
    }`,
  styles: `
    .kv { display:grid; grid-template-columns:repeat(auto-fill, minmax(210px, 1fr)); gap:10px 20px; margin:0 0 8px; }
    .kv dt { color:var(--mat-sys-on-surface-variant); font-size:.8125rem; } .kv dd { margin:1px 0 0; font-weight:500; word-break:break-word; }
    .sous { margin-top:14px; padding-left:12px; border-left:3px solid var(--mat-sys-primary-container); } h4 { margin:0 0 8px; font-weight:600; }
    .t { border-collapse:collapse; width:100%; font-size:.875rem; } th { text-align:left; color:var(--mat-sys-on-surface-variant); font-weight:500; padding:6px 10px; border-bottom:1px solid var(--mat-sys-outline-variant); white-space:nowrap; }
    td { padding:6px 10px; border-bottom:1px solid var(--mat-sys-surface-container); vertical-align:top; } td a { color:var(--mat-sys-primary); } td mat-icon { font-size:18px; width:18px; height:18px; }`,
})
export class DetailViewer {
  readonly valeur = input<unknown>(null);
  readonly profondeur = input(0);
  protected readonly lib = libelle;

  private static objet(v: unknown): v is Record<string, unknown> { return v !== null && typeof v === 'object' && !Array.isArray(v); }

  protected readonly tableau = computed(() => {
    const v = this.valeur();
    if (!Array.isArray(v) || v.length === 0 || !v.every(DetailViewer.objet)) return null;
    const colonnes: string[] = [];
    for (const l of v as Record<string, unknown>[]) for (const k of Object.keys(l)) if (!colonnes.includes(k) && k !== 'id' && !DetailViewer.objet(l[k]) && !Array.isArray(l[k])) colonnes.push(k);
    return { colonnes, lignes: v as Record<string, unknown>[] };
  });
  protected readonly liste = computed(() => { const v = this.valeur(); return Array.isArray(v) && !this.tableau() ? v : null; });
  protected readonly entrees = computed<Entree[] | null>(() => {
    const v = this.valeur();
    return DetailViewer.objet(v) ? Object.entries(v).map(([cle, valeur]) => ({ cle, valeur })) : null;
  });
  protected readonly scalaires = computed(() => (this.entrees() ?? []).filter(e => e.valeur === null || typeof e.valeur !== 'object'));
  protected readonly imbriques = computed(() => (this.entrees() ?? []).filter(e => e.valeur !== null && typeof e.valeur === 'object' && !(Array.isArray(e.valeur) && e.valeur.length === 0)));

  protected estNombre(v: unknown): boolean { return typeof v === 'number'; }
  protected estUrl(cle: string, v: unknown): boolean { return /url|lien/i.test(cle) && typeof v === 'string' && /^https?:\/\//i.test(v); }

  protected texte(cle: string, v: unknown): string {
    if (v === null || v === undefined) return '—';
    if (typeof v === 'boolean') return v ? 'Oui' : 'Non';
    if (typeof v === 'number') return ARGENT.test(cle) && !RATIO.test(cle) ? formaterXof(v) : formaterNombre(v);
    if (typeof v === 'string') {
      if (DATE.test(v)) { const d = new Date(v); if (!Number.isNaN(d.getTime())) return d.toLocaleDateString('fr-FR'); }
      return libelle(v) === v || !/^[A-Z_]+$/.test(v) ? v : libelle(v);
    }
    return JSON.stringify(v);
  }
}
