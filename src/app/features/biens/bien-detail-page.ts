import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import {formaterPourcentage, libelle} from '../../core/format';
import {BienResponse, EstimationResumeResponse, RevisionBien} from '../../core/models';
import { BienService } from '../../core/services';
import { XofPipe } from '../../core/xof.pipe';
import { BadgeStatut, Chargement, ErreurPanneau, EtatVide } from '../../shared/ui';
import {NombrePipe} from "../../core/nombre.pipe";

@Component({
  selector: 'app-bien-detail-page',
    imports: [DatePipe, RouterLink, XofPipe, MatButtonModule, MatIconModule, MatProgressSpinnerModule, MatTableModule, BadgeStatut, Chargement, EtatVide, ErreurPanneau, NombrePipe],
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
                    <p class="discret">« Calculer » applique les méthodes disponibles à ce bien et enregistre une nouvelle estimation. Chaque calcul conserve sa propre version dans l'historique.</p>
                </div>
                <div class="ligne">
                    <a mat-button routerLink="/biens"><mat-icon>arrow_back</mat-icon> Biens</a>
                    <a mat-stroked-button [routerLink]="['/biens', b.id, 'modifier']"><mat-icon>edit</mat-icon> Modifier</a>
                    <button mat-flat-button (click)="lancer()" [disabled]="enCours()">
                        <mat-icon>calculate</mat-icon> @if (enCours()) { <mat-spinner diameter="18" /> } @else { Lancer l’estimation }
                    </button>
                </div>
            </div>

            <app-erreur-panneau [erreur]="erreurEstimation()" />

            @if (obsolete()) {
                <div class="erreur-bandeau" role="status" style="padding:12px 16px;margin-bottom:16px;border-radius:12px;background:#fffaf0;border:1px solid #f1dfb8;color:#7a4a00">
                    <strong>Le bien a été modifié depuis la dernière estimation.</strong> Calculez une nouvelle estimation, puis remplacez le dossier émis depuis sa page « Dossier client ».
                </div>
            }

            <section class="carte">
                <h2>Caractéristiques</h2>
                <dl class="fiche">
                    <div><dt>Superficie de la parcelle</dt><dd>{{ b.surfaceTerrainM2 | nombre }} m²</dd></div>
                    <div><dt>Type de voie</dt><dd>{{ b.typeVoie?.libelle }}</dd></div>
                    <div><dt>Topographie</dt><dd>{{ b.topographie?.libelle }}</dd></div>
                    <div><dt>Statut juridique</dt><dd>{{ b.statutJuridique?.libelle }}</dd></div>
                    <div><dt>Viabilisation</dt><dd>{{ b.viabilisations.length ? joindre(b) : 'Aucune' }}</dd></div>
                    @if (b.nature === 'BATI') {
                        <div><dt>Type de bien</dt><dd>{{ b.typeBien?.libelle }}</dd></div>
                        <div><dt>Standing</dt><dd>{{ b.standing?.libelle }}</dd></div>
                        <div><dt>Surface habitable (bâtie)</dt><dd>{{ b.surfaceTerrainM2 | nombre }} m²</dd></div>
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
                @if (b.criteres.length) {
                    <h3>Critères qualitatifs</h3>
                    <div class="ligne">@for (c of b.criteres; track c.id) {
                        <span class="puce" [class.ok]="c.coefficient > 0" [class.alerte]="c.coefficient < 0" [title]="c.justification">
                            {{ c.critere?.libelle }} · {{ pctSigne(c.coefficient) }}</span> }</div>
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

            @if (revisions().length) {
                <section class="carte">
                    <h2>Journal des modifications</h2>
                    <ul>@for (r of revisions(); track $index) {
                        <li><strong>Révision {{ r.numero }}</strong> · {{ lib(r.champ) }} : « {{ r.ancienneValeur ?? '∅' }} » → « {{ r.nouvelleValeur ?? '∅' }} »
                            · {{ r.modifiePar }}, {{ dateFr(r.date) }} · motif : {{ r.motif }}</li> }</ul>
                </section>
            }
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
  protected pctSigne(v: number): string { return (v > 0 ? '+' : '') + formaterPourcentage(v); }

  protected readonly revisions = signal<RevisionBien[]>([]);
  protected dateFr(iso: string): string { return new Date(iso).toLocaleString('fr-FR'); }
    /** Vrai si le bien a été modifié après la dernière estimation. */
  protected obsolete(): boolean {
        const r = this.revisions(), h = this.historique();
        if (!r.length || !h || h.length === 0) return false;
        return new Date(h[0].dateCreation) < new Date(r[r.length - 1].date);
  }

  ngOnInit(): void {
    const id = Number(this.id());
    this.api.obtenir(id).subscribe({ next: b => this.bien.set(b), error: e => this.erreurBien.set(enErreurApi(e)) });
    this.rechargerHistorique();
    if (this.estimer()) {
      this.router.navigate([], { queryParams: { estimer: null }, queryParamsHandling: 'merge', replaceUrl: true });
      this.lancer();
    }
    this.api.revisions(id).subscribe({ next: r => this.revisions.set(r), error: () => this.revisions.set([]) });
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
