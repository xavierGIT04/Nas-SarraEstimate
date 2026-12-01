import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { formaterPourcentage, libelle } from '../../core/format';
import { lireDetail } from '../../core/json-detail';
import { EstimationResponse, ResultatMethodeResponse } from '../../core/models';
import { BienService } from '../../core/services';
import { XofPipe } from '../../core/xof.pipe';
import { BadgeStatut, Chargement, ErreurPanneau, Fourchette, JaugeConfiance } from '../../shared/ui';
import { DetailViewer } from './detail-viewer';

@Component({
  selector: 'app-estimation-page',
  imports: [DatePipe, RouterLink, XofPipe, MatButtonModule, MatExpansionModule, MatIconModule, BadgeStatut, Chargement, ErreurPanneau, Fourchette, JaugeConfiance, DetailViewer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (erreur()) { <app-erreur-panneau [erreur]="erreur()" /> }
    @else if (!est()) { <div class="carte"><app-chargement [nombre]="6" /></div> }
    @else {
        @if (est(); as e) {
            <div class="page-entete">
                <div><h1>Estimation #{{ e.id }}</h1>
                    <p>{{ lib(e.nature) }} · {{ e.dateCreation | date:'dd MMMM yyyy à HH:mm':'':'fr' }} @if (e.demandePar) { · par {{ e.demandePar }} }</p></div>
                <div class="ligne">
                    <a mat-stroked-button [routerLink]="['/estimations', e.id, 'dossier']"><mat-icon>description</mat-icon> Dossier client</a>
                    <a mat-button [routerLink]="['/biens', e.bienId]"><mat-icon>arrow_back</mat-icon> Retour au bien</a>
                </div>
            </div>

            <section class="carte hero">
                <div class="hero-prix">
                    <div class="ligne"><app-badge-statut [statut]="e.statut" />
                        @if (e.statut === 'PARTIELLE') { <span class="discret">Certaines méthodes n’ont pas pu conclure.</span> }</div>
                    <div class="etiquette">Prix central estimé</div>
                    <div class="central montant">{{ e.prixCentral | xof }}</div>
                    <app-fourchette [min]="e.prixMin" [central]="e.prixCentral" [max]="e.prixMax" />
                </div>
                <div class="hero-conf"><app-jauge-confiance [valeur]="e.indiceConfiance" /></div>
            </section>

            @if (e.avertissements.length) {
                <section class="carte avert">
                    <h2><mat-icon>warning_amber</mat-icon> À savoir avant de s’appuyer sur ce résultat</h2>
                    <ul>@for (a of avertissements(); track $index) { <li>@if (a.methode) { <span class="puce info">{{ lib(a.methode) }}</span> } {{ a.texte }}</li> }</ul>
                </section>
            }

            <section class="carte">
                <h2>Détail par méthode</h2>
                <mat-accordion multi>
                    @for (m of e.methodes; track m.methode) {
                        <mat-expansion-panel>
                            <mat-expansion-panel-header>
                                <mat-panel-title>{{ lib(m.methode) }}</mat-panel-title>
                                <mat-panel-description class="montant">{{ m.prixCentral | xof }}
                                    <span class="discret">· confiance {{ pct(m.indiceConfiance) }} · part {{ pct(m.partFusion) }}</span></mat-panel-description>
                            </mat-expansion-panel-header>
                            <app-fourchette [min]="m.prixMin" [central]="m.prixCentral" [max]="m.prixMax" />
                            @let d = detail(m);
                            @if (d.brut) { <pre class="brut">{{ d.brut }}</pre> }
                            @else {
                                @if (d.avertissements.length) { <ul class="avert-m">@for (a of d.avertissements; track $index) { <li>{{ a }}</li> }</ul> }
                                <div class="calcul"><app-detail-viewer [valeur]="d.calcul" /></div>
                            }
                        </mat-expansion-panel>
                    }
                </mat-accordion>
            </section>
        }
      
    }`,
  styles: `
    .hero { display:flex; gap:32px; align-items:center; justify-content:space-between; flex-wrap:wrap; background:linear-gradient(135deg,#f2f9fe,#fff 60%); }
    .hero-prix { flex:1 1 380px; display:grid; gap:10px; } .etiquette { color:var(--mat-sys-on-surface-variant); margin-top:6px; }
    .central { font-size:clamp(2rem, 5vw, 3rem); font-weight:700; letter-spacing:-.02em; color:#07456f; line-height:1.1; }
    .avert { background:#fffaf0; border-color:#f1dfb8; } .avert h2 { display:flex; gap:8px; align-items:center; font-size:1.0625rem; } .avert ul { margin:0; padding-left:20px; display:grid; gap:6px; }
    .avert-m { margin:12px 0 0; padding-left:20px; color:#7a4a00; } .calcul { margin-top:16px; } .brut { white-space:pre-wrap; background:var(--mat-sys-surface-container); padding:12px; border-radius:12px; }`,
})
export class EstimationPage implements OnInit {
  private readonly api = inject(BienService);
  readonly id = input.required<string>();
  protected readonly est = signal<EstimationResponse | null>(null);
  protected readonly erreur = signal<ErreurApi | null>(null);
  protected readonly lib = libelle;
  protected readonly pct = formaterPourcentage;

  /** Les avertissements des méthodes sont préfixés « [METHODE] » par l'orchestrateur : on les sépare pour l'affichage. */
  protected readonly avertissements = computed(() => (this.est()?.avertissements ?? []).map(a => {
    const m = /^\[([A-Z_]+)\]\s*(.*)$/.exec(a);
    return m ? { methode: m[1], texte: m[2] } : { methode: null, texte: a };
  }));

  ngOnInit(): void {
    this.api.estimation(Number(this.id())).subscribe({ next: e => this.est.set(e), error: e => this.erreur.set(enErreurApi(e)) });
  }
  protected detail(m: ResultatMethodeResponse) { return lireDetail(m.detail); }
}
