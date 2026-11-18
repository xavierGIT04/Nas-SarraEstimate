import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { ErreurApi } from '../core/erreur-api';
import { StatutEstimation } from '../core/models';
import { SEUILS_JAUGE, formaterPourcentage, formaterXof } from '../core/format';

@Component({
  selector: 'app-etat-vide',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="etat-vide">
      <mat-icon aria-hidden="true">{{ icone() }}</mat-icon>
      <h3>{{ titre() }}</h3>
      @if (message()) { <p>{{ message() }}</p> }
      <div class="actions"><ng-content /></div>
    </div>`,
  styles: `
    .etat-vide { display:flex; flex-direction:column; align-items:center; text-align:center; padding:48px 24px; color:var(--mat-sys-on-surface-variant); }
    mat-icon { font-size:48px; width:48px; height:48px; color:var(--mat-sys-primary); opacity:.7; }
    h3 { margin:12px 0 4px; color:var(--mat-sys-on-surface); font-weight:500; }
    p { margin:0 0 16px; max-width:46ch; }
    .actions { display:flex; gap:8px; flex-wrap:wrap; justify-content:center; }`,
})
export class EtatVide {
  readonly icone = input('inbox');
  readonly titre = input.required<string>();
  readonly message = input<string>('');
}

@Component({
  selector: 'app-chargement',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="skeleton-bloc" role="status" aria-label="Chargement en cours">
      @for (l of lignes(); track l) { <div class="skeleton" [style.width.%]="100 - (l % 3) * 15"></div> }
    </div>`,
  styles: `
    .skeleton-bloc { display:grid; gap:12px; padding:8px 0; }
    .skeleton { height:18px; border-radius:8px; background:linear-gradient(90deg,#eef3f8 25%,#f8fbfd 37%,#eef3f8 63%); background-size:400% 100%; animation:shimmer 1.4s ease infinite; }
    @keyframes shimmer { 0% { background-position:100% 50%; } 100% { background-position:0 50%; } }
    @media (prefers-reduced-motion: reduce) { .skeleton { animation:none; } }`,
})
export class Chargement {
  readonly nombre = input(4);
  protected readonly lignes = computed(() => Array.from({ length: this.nombre() }, (_, i) => i));
}

@Component({
  selector: 'app-badge-statut',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule],
  template: `<span class="badge" [class]="'badge s-' + statut()"><mat-icon aria-hidden="true">{{ icone() }}</mat-icon>{{ texte() }}</span>`,
  styles: `
    .badge { display:inline-flex; align-items:center; gap:4px; padding:2px 10px 2px 6px; border-radius:999px; font-size:.8125rem; font-weight:500; }
    mat-icon { font-size:16px; width:16px; height:16px; }
    .s-CALCULEE { background:#dff3ea; color:#14532d; }
    .s-PARTIELLE { background:#fdf0d5; color:#7a4a00; }
    .s-ARCHIVEE { background:#e8edf2; color:#3d4b59; }`,
})
export class BadgeStatut {
  readonly statut = input.required<StatutEstimation>();
  protected texte = computed(() => ({ CALCULEE: 'Complète', PARTIELLE: 'Partielle', ARCHIVEE: 'Archivée' })[this.statut()]);
  protected icone = computed(() => ({ CALCULEE: 'check_circle', PARTIELLE: 'error_outline', ARCHIVEE: 'inventory_2' })[this.statut()]);
}

@Component({
  selector: 'app-jauge-confiance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="jauge" role="img" [attr.aria-label]="'Indice de confiance : ' + pct()">
      <svg viewBox="0 0 120 70" width="100%">
        <path d="M10 60 A50 50 0 0 1 110 60" fill="none" stroke="#e3ebf3" stroke-width="12" stroke-linecap="round" pathLength="100" />
        <path d="M10 60 A50 50 0 0 1 110 60" fill="none" [attr.stroke]="couleur()" stroke-width="12" stroke-linecap="round"
              pathLength="100" [attr.stroke-dasharray]="remplissage() + ' 100'" />
        <text x="60" y="52" text-anchor="middle" class="val">{{ pct() }}</text>
      </svg>
      <div class="mot" [style.color]="couleur()">{{ mot() }}</div>
    </div>`,
  styles: `
    .jauge { text-align:center; width:150px; }
    .val { font-size:20px; font-weight:600; fill:var(--mat-sys-on-surface); }
    .mot { font-size:.8125rem; font-weight:500; margin-top:-4px; }`,
})
export class JaugeConfiance {
  readonly valeur = input<number | null>(null);
  private readonly v = computed(() => Math.min(1, Math.max(0, this.valeur() ?? 0)));
  protected pct = computed(() => (this.valeur() == null ? '—' : formaterPourcentage(this.v())));
  protected remplissage = computed(() => this.v() * 100);
  protected couleur = computed(() => (this.v() >= SEUILS_JAUGE.elevee ? '#1c8a5a' : this.v() >= SEUILS_JAUGE.moyenne ? '#0b7fc4' : '#c77700'));
  protected mot = computed(() => (this.valeur() == null ? 'Non évaluée' : this.v() >= SEUILS_JAUGE.elevee ? 'Confiance élevée' : this.v() >= SEUILS_JAUGE.moyenne ? 'Confiance moyenne' : 'Confiance faible'));
}

@Component({
  selector: 'app-fourchette',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="four">
      <div class="barre"><div class="plage" [style.left.%]="0" [style.right.%]="0"></div>
        <div class="repere" [style.left.%]="position()"></div></div>
      <div class="bornes"><span>{{ fmt(min()) }}</span><span>{{ fmt(max()) }}</span></div>
    </div>`,
  styles: `
    .barre { position:relative; height:10px; border-radius:999px; background:#e3ebf3; }
    .plage { position:absolute; top:0; bottom:0; border-radius:999px; background:linear-gradient(90deg,#9fd3f3,#3aa6e6,#9fd3f3); }
    .repere { position:absolute; top:-5px; width:6px; height:20px; margin-left:-3px; border-radius:3px; background:#0b5f95; }
    .bornes { display:flex; justify-content:space-between; font-size:.8125rem; color:var(--mat-sys-on-surface-variant); margin-top:8px; }`,
})
export class Fourchette {
  readonly min = input.required<number>();
  readonly central = input.required<number>();
  readonly max = input.required<number>();
  protected position = computed(() => {
    const e = this.max() - this.min();
    return e > 0 ? Math.min(100, Math.max(0, ((this.central() - this.min()) / e) * 100)) : 50;
  });
  protected fmt = formaterXof;
}

@Component({
  selector: 'app-erreur-panneau',
  imports: [MatIconModule, MatButtonModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (erreur(); as e) {
      <div class="erreur" role="alert">
        <mat-icon aria-hidden="true">{{ e.statut === 422 ? 'rule' : 'error_outline' }}</mat-icon>
        <div class="corps">
          <strong>{{ e.message }}</strong>
          @if (e.aide) { <p>{{ e.aide }}</p> }
          @if (e.raisons.length) { <ul>@for (r of e.raisons; track r) { <li>{{ r }}</li> }</ul> }
          @if (e.lien; as l) { <a mat-flat-button [routerLink]="l.route" [queryParams]="l.queryParams">{{ l.libelle }}</a> }
        </div>
      </div>
    }`,
  styles: `
    .erreur { display:flex; gap:12px; padding:16px; border-radius:16px; background:#fff5f2; border:1px solid #f3cfc4; color:#5a1d10; }
    mat-icon { color:#b3402a; flex:none; }
    .corps p { margin:4px 0 8px; } ul { margin:4px 0 8px 18px; padding:0; }`,
})
export class ErreurPanneau {
  readonly erreur = input<ErreurApi | null>(null);
}
