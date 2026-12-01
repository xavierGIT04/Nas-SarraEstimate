import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { libelle } from '../../core/format';
import { BienResponse, EstimationResumeResponse } from '../../core/models';
import { BienService } from '../../core/services';
import { XofPipe } from '../../core/xof.pipe';
import { BadgeStatut, Chargement, ErreurPanneau, EtatVide } from '../../shared/ui';

@Component({
  selector: 'app-bien-detail-page',
  imports: [DatePipe, RouterLink, XofPipe, MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatTableModule, BadgeStatut, Chargement, EtatVide, ErreurPanneau],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (erreurBien()) { <app-erreur-panneau [erreur]="erreurBien()" /> }
    @else if (!bien()) { <div class="carte"><app-chargement [nombre]="6" /></div> }
    @else {
        @if (bien(); as b){
            <div class="page-entete">
                <div>
                    <h1>{{ lib(b.nature) }} · {{ b.quartier?.libelle }}
                    @if (b.ville) {, {{ b.ville.libelle }}}
                    </h1>
                    <p>{{ b.adresse ?? 'Adresse non renseignée' }} · saisi le {{ b.dateCreation | date:'dd MMMM yyyy':'':'fr' }}</p>
                </div>
                <div class="ligne">
                    <a mat-button routerLink="/biens"><mat-icon>arrow_back</mat-icon> Biens</a>
                    <button mat-flat-button (click)="lancer()" [disabled]="enCours()">
                        <mat-icon>calculate</mat-icon> @if (enCours()) { <mat-spinner diameter="18" /> } @else { Lancer l’estimation }
                    </button>
                </div>
            </div>

            <app-erreur-panneau [erreur]="erreurEstimation()" />

            <section class="carte">
                <h2>Caractéristiques</h2>
                <dl class="fiche">
                    <div><dt>Surface du terrain</dt><dd>{{ b.surfaceTerrainM2 }} m²</dd></div>
                    <div><dt>Type de voie</dt><dd>{{ b.typeVoie?.libelle }}</dd></div>
                    <div><dt>Topographie</dt><dd>{{ b.topographie?.libelle }}</dd></div>
                    <div><dt>Statut juridique</dt><dd>{{ b.statutJuridique?.libelle }}</dd></div>
                    <div><dt>Viabilisation</dt><dd>{{ b.viabilisations.length ? joindre(b) : 'Aucune' }}</dd></div>
                    @if (b.nature === 'BATI') {
                        <div><dt>Type de bien</dt><dd>{{ b.typeBien?.libelle }}</dd></div>
                        <div><dt>Standing</dt><dd>{{ b.standing?.libelle }}</dd></div>
                        <div><dt>Surface bâtie</dt><dd>{{ b.surfaceBatieM2 }} m²</dd></div>
                        <div><dt>Année de construction</dt><dd>{{ b.anneeConstruction }}</dd></div>
                        @if (b.nombreNiveaux) { <div><dt>Niveaux</dt><dd>{{ b.nombreNiveaux }}</dd></div> }
                        <div><dt>Locatif / commercial</dt><dd>{{ b.locatifOuCommercial ? 'Oui' : 'Non' }}</dd></div>
                        @if (b.loyerMensuelActuel) { <div><dt>Loyer mensuel actuel</dt><dd class="montant">{{ b.loyerMensuelActuel | xof }}</dd></div> }
                        @if (b.nombreLotsLocatifs) { <div><dt>Lots locatifs</dt><dd>{{ b.nombreLotsLocatifs }}</dd></div> }
                    }
                </dl>
                @if (b.equipements.length) {
                    <h3>Équipements</h3>
                    <div class="ligne">@for (e of b.equipements; track e.id) {
                        <span class="puce info">{{ e.typeEquipement?.libelle }} · {{ e.montantRetenu | xof }}{{ e.montant == null ? ' (catalogue)' : '' }}</span> }</div>
                }
            </section>

            <section class="carte">
                <h2>Historique des estimations</h2>
                @if (!historique()) { <app-chargement [nombre]="3" /> }
                @else if (historique()!.length === 0) {
                    <app-etat-vide icone="calculate" titre="Pas encore d’estimation" message="Lancez l’estimation pour obtenir une fourchette de prix.">
                        <button mat-flat-button (click)="lancer()" [disabled]="enCours()">Lancer l’estimation</button>
                    </app-etat-vide>
                } @else {
                    <div class="table-defilante">
                        <table mat-table [dataSource]="historique()!">
                            <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Date</th><td mat-cell *matCellDef="let e">{{ e.dateCreation | date:'dd/MM/yyyy HH:mm' }}</td></ng-container>
                            <ng-container matColumnDef="statut"><th mat-header-cell *matHeaderCellDef>Statut</th><td mat-cell *matCellDef="let e"><app-badge-statut [statut]="e.statut" /></td></ng-container>
                            <ng-container matColumnDef="central"><th mat-header-cell *matHeaderCellDef>Prix central</th><td mat-cell *matCellDef="let e" class="montant"><strong>{{ e.prixCentral | xof }}</strong></td></ng-container>
                            <ng-container matColumnDef="fourchette"><th mat-header-cell *matHeaderCellDef>Fourchette</th><td mat-cell *matCellDef="let e" class="montant discret">{{ e.prixMin | xof }} – {{ e.prixMax | xof }}</td></ng-container>
                            <ng-container matColumnDef="confiance"><th mat-header-cell *matHeaderCellDef>Confiance</th><td mat-cell *matCellDef="let e">{{ e.indiceConfiance == null ? '—' : (e.indiceConfiance * 100).toFixed(0) + ' %' }}</td></ng-container>
                            <ng-container matColumnDef="par"><th mat-header-cell *matHeaderCellDef>Demandée par</th><td mat-cell *matCellDef="let e">{{ e.demandePar ?? '—' }}</td></ng-container>
                            <tr mat-header-row *matHeaderRowDef="colonnes"></tr>
                            <tr mat-row *matRowDef="let row; columns: colonnes" class="ligne-cliquable" tabindex="0" (click)="ouvrir(row)" (keydown.enter)="ouvrir(row)"></tr>
                        </table>
                    </div>
                }
            </section>
        }
      
    }
  `,
  styles: `
    .fiche { display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:16px 24px; margin:0; }
    .fiche dt { color:var(--mat-sys-on-surface-variant); font-size:.8125rem; } .fiche dd { margin:2px 0 0; font-weight:500; }`,
})
export class BienDetailPage implements OnInit {
  private readonly api = inject(BienService);
  private readonly router = inject(Router);
  readonly id = input.required<string>();
  readonly estimer = input<string>();

  protected readonly bien = signal<BienResponse | null>(null);
  protected readonly historique = signal<EstimationResumeResponse[] | null>(null);
  protected readonly erreurBien = signal<ErreurApi | null>(null);
  protected readonly erreurEstimation = signal<ErreurApi | null>(null);
  protected readonly enCours = signal(false);
  protected readonly colonnes = ['date', 'statut', 'central', 'fourchette', 'confiance', 'par'];
  protected readonly lib = libelle;

  ngOnInit(): void {
    const id = Number(this.id());
    this.api.obtenir(id).subscribe({ next: b => this.bien.set(b), error: e => this.erreurBien.set(enErreurApi(e)) });
    this.rechargerHistorique();
    if (this.estimer()) {
      this.router.navigate([], { queryParams: { estimer: null }, queryParamsHandling: 'merge', replaceUrl: true });
      this.lancer();
    }
  }

  private rechargerHistorique(): void {
    this.api.historiqueEstimations(Number(this.id())).subscribe({ next: h => this.historique.set(h), error: () => this.historique.set([]) });
  }

  protected joindre(b: BienResponse): string { return b.viabilisations.map(v => v.libelle).join(', '); }
  protected ouvrir(e: EstimationResumeResponse): void { this.router.navigate(['/estimations', e.id]); }

  protected lancer(): void {
    if (this.enCours()) return;
    this.enCours.set(true);
    this.erreurEstimation.set(null);
    this.api.estimer(Number(this.id())).subscribe({
      next: r => this.router.navigate(['/estimations', r.id]),
      error: e => { this.erreurEstimation.set(enErreurApi(e)); this.enCours.set(false); this.rechargerHistorique(); },
    });
  }
}
