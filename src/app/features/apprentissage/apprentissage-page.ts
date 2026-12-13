import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { formaterXof, libelle } from '../../core/format';
import { LimiteRecalibrage, RecalibrageResponse } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { ApprentissageService } from '../../core/services';
import { ConfirmationDialog } from '../../shared/confirmation-dialog';
import { ErreurPanneau } from '../../shared/ui';

const NF_COEF = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const NF_RATIO = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const NF_TAUX = new Intl.NumberFormat('fr-FR', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 });

@Component({
    selector: 'app-apprentissage-page',
    imports: [DatePipe, MatButtonModule, MatIconModule, MatProgressSpinnerModule, ErreurPanneau],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="page-entete">
            <div>
                <h1>Apprentissage continu</h1>
                <p>Le recalibrage ajuste le <strong>coefficient de zone</strong> et le <strong>taux de capitalisation</strong> des quartiers, puis le <strong>coût de construction</strong> des standings, à partir des ventes validées pas encore prises en compte. Chaque modification est historisée (origine « Apprentissage ») et restaurable depuis le Paramétrage.</p>
            </div>
            <div class="ligne">
                <button mat-stroked-button (click)="simuler()" [disabled]="enCours()"><mat-icon>science</mat-icon> Simuler</button>
                <button mat-flat-button (click)="recalibrer()" [disabled]="enCours()"><mat-icon>model_training</mat-icon> Recalibrer</button>
                @if (enCours()) { <mat-spinner diameter="22" /> }
            </div>
        </div>

        <app-erreur-panneau [erreur]="erreur()" />

        @if (bilan(); as b) {
            <div class="bandeau" [class.simulation]="b.simulation" role="status">
                <mat-icon>{{ b.simulation ? 'science' : 'check_circle' }}</mat-icon>
                <div>
                    <strong>{{ b.simulation ? 'Simulation : rien n’a été modifié.' : 'Recalibrage appliqué le ' + (b.date | date:'dd/MM/yyyy HH:mm') + '.' }}</strong>
                    <div class="discret">{{ b.transactionsExaminees }} transaction(s) examinée(s) · {{ b.transactionsIntegrees }} {{ b.simulation ? 'seraient intégrée(s)' : 'intégrée(s)' }}</div>
                </div>
            </div>

            <section class="carte">
                <h2>Coefficient de zone</h2>
                @if (b.quartiers.length === 0) { <p class="discret">Aucun quartier recalibré.</p> }
                @else {
                    <div class="table-defilante"><table class="t">
                        <thead><tr><th>Quartier</th><th>Ancien</th><th>Nouveau</th><th>Ratio médian</th><th>Ventes</th><th>Limite</th></tr></thead>
                        <tbody>@for (q of b.quartiers; track q.quartierId) {
                            <tr><td><strong>{{ q.libelle }}</strong></td><td class="montant">{{ coef(q.ancienCoefficient) }}</td>
                                <td class="montant"><strong>{{ coef(q.nouveauCoefficient) }}</strong></td><td class="montant">{{ ratio(q.ratioMedian) }}</td>
                                <td>{{ q.transactionsUtilisees }}</td><td>{{ limite(q.limite) }}</td></tr> }</tbody>
                    </table></div>
                }
            </section>

            <section class="carte">
                <h2>Taux de capitalisation</h2>
                @if (b.rendements.length === 0) {
                    <p class="discret">Aucun taux recalibré : il faut assez de ventes de biens locatifs avec un loyer constaté dans le quartier.</p>
                } @else {
                    <div class="table-defilante"><table class="t">
                        <thead><tr><th>Quartier</th><th>Ancien</th><th>Nouveau</th><th>Taux observé médian</th><th>Ventes</th><th>Limite</th></tr></thead>
                        <tbody>@for (r of b.rendements; track r.quartierId) {
                            <tr><td><strong>{{ r.libelle }}</strong></td>
                                <td class="montant">{{ taux(r.ancienTaux) }} @if (r.ancienTauxParDefaut) { <span class="puce">taux par défaut</span> }</td>
                                <td class="montant"><strong>{{ taux(r.nouveauTaux) }}</strong></td><td class="montant">{{ taux(r.tauxObserveMedian) }}</td>
                                <td>{{ r.transactionsUtilisees }}</td><td>{{ limite(r.limite) }}</td></tr> }</tbody>
                    </table></div>
                }
            </section>

            <section class="carte">
                <h2>Coût de construction par standing</h2>
                @if (b.standings.length === 0) {
                    <p class="discret">Aucun coût recalibré : il faut assez de ventes de biens bâtis d’un même standing, dans des quartiers déjà bien calibrés.
                        @if (b.transactionsCoutEnAttenteCalibrage > 0) { {{ b.transactionsCoutEnAttenteCalibrage }} vente(s) attendent que leur quartier soit assez calibré. }</p>
                } @else {
                    <div class="table-defilante"><table class="t">
                        <thead><tr><th>Standing</th><th>Ancien (par m²)</th><th>Nouveau (par m²)</th><th>Coût observé médian</th><th>Ratio médian</th><th>Ventes</th><th>Limite</th></tr></thead>
                        <tbody>@for (s of b.standings; track s.standingId) {
                            <tr><td><strong>{{ s.libelle }}</strong></td><td class="montant">{{ xof(s.ancienCout) }}</td>
                                <td class="montant"><strong>{{ xof(s.nouveauCout) }}</strong></td><td class="montant">{{ xof(s.coutObserveMedian) }}</td>
                                <td class="montant">{{ ratio(s.ratioMedian) }}</td><td>{{ s.transactionsUtilisees }}</td><td>{{ limite(s.limite) }}</td></tr> }</tbody>
                    </table></div>
                    @if (b.transactionsCoutEnAttenteCalibrage > 0) {
                        <p class="discret">{{ b.transactionsCoutEnAttenteCalibrage }} autre(s) vente(s) attendent que leur quartier soit assez calibré.</p>
                    }
                }
            </section>

            @if (b.quartiersEnAttente.length) {
                <section class="carte">
                    <h2>Quartiers en attente</h2>
                    <p class="discret">Pas assez de ventes exploitables : elles sont conservées pour un prochain recalibrage.</p>
                    <ul>@for (q of b.quartiersEnAttente; track q.quartierId) {
                        <li><strong>{{ q.libelle }}</strong> : {{ q.transactionsDisponibles }} vente(s) sur {{ q.minimumRequis }} requise(s)</li> }</ul>
                </section>
            }

            @if (b.standingsEnAttente.length) {
                <section class="carte">
                    <h2>Standings en attente</h2>
                    <p class="discret">Pas assez de ventes exploitables pour modifier le coût : elles sont conservées pour un prochain recalibrage.</p>
                    <ul>@for (s of b.standingsEnAttente; track s.standingId) {
                        <li><strong>{{ s.libelle }}</strong> : {{ s.transactionsDisponibles }} vente(s) sur {{ s.minimumRequis }} requise(s)</li> }</ul>
                </section>
            }

            @if (b.ventesMarcheEnAttente > 0) {
                <p class="discret">{{ b.ventesMarcheEnAttente }} vente(s) du marché attendent que leur quartier atteigne le minimum de ventes.</p>
            }
            @if (b.ventesMarcheEcartees.length) {
                <section class="carte avert">
                    <h2><mat-icon>warning_amber</mat-icon> Ventes du marché non utilisées pour apprendre</h2>
                    <p class="discret">Elles restent utilisables par les estimations. Complétez-les (site, vérification) ou laissez-les ainsi.</p>
                    <ul>@for (v of b.ventesMarcheEcartees; track v.venteId) { <li><strong>Vente #{{ v.venteId }}</strong> : {{ v.raison }}</li> }</ul>
                </section>
            }

            @if (b.transactionsEcartees.length) {
                <section class="carte avert">
                    <h2><mat-icon>warning_amber</mat-icon> Transactions écartées</h2>
                    <p class="discret">Elles restent en attente et seront signalées à chaque recalibrage tant qu’elles ne sont pas corrigées (prix, standing, année de construction) ou annulées.</p>
                    <ul>@for (t of b.transactionsEcartees; track t.transactionId) {
                        <li><strong>Transaction #{{ t.transactionId }}</strong> (bien #{{ t.bienId }}) : {{ t.raison }}</li> }</ul>
                </section>
            }
            · {{ b.ventesMarcheIntegrees }} vente(s) du marché {{ b.simulation ? 'seraient intégrée(s)' : 'intégrée(s)' }}
        }`,
    styles: `
      .bandeau { display:flex; gap:12px; align-items:center; padding:14px 18px; margin-bottom:20px; border-radius:16px; background:#e9f6ef; color:#14532d; }
      .bandeau.simulation { background:#fdf0d5; color:#7a4a00; }
      .avert { background:#fffaf0; border-color:#f1dfb8; } .avert h2 { display:flex; gap:8px; align-items:center; font-size:1.0625rem; }
      ul { margin:0; padding-left:20px; display:grid; gap:6px; }
      .t { border-collapse:collapse; width:100%; font-size:.875rem; }
      th { text-align:left; color:var(--mat-sys-on-surface-variant); font-weight:500; padding:6px 10px; border-bottom:1px solid var(--mat-sys-outline-variant); white-space:nowrap; }
      td { padding:6px 10px; border-bottom:1px solid var(--mat-sys-surface-container); vertical-align:top; }`,
})
export class ApprentissagePage {
    private readonly api = inject(ApprentissageService);
    private readonly dialog = inject(MatDialog);
    private readonly notif = inject(NotificationService);

    protected readonly bilan = signal<RecalibrageResponse | null>(null);
    protected readonly enCours = signal(false);
    protected readonly erreur = signal<ErreurApi | null>(null);

    protected readonly xof = formaterXof;
    protected readonly coef = (v: number): string => NF_COEF.format(v);
    protected readonly ratio = (v: number): string => NF_RATIO.format(v);
    protected readonly taux = (v: number): string => NF_TAUX.format(v).replace(/[\u202f\u00a0]/g, '\u00a0');
    protected limite(l: LimiteRecalibrage | null): string { return l ? libelle(l) : '—'; }

    protected simuler(): void { this.lancer(true); }

    protected recalibrer(): void {
        this.dialog.open(ConfirmationDialog, { data: {
                titre: 'Lancer le recalibrage réel ?',
                message: 'Les coefficients de zone, les taux de capitalisation et les coûts de construction concernés seront modifiés (historisés et restaurables). Les ventes prises en compte ne pourront plus être annulées. Une simulation permet de vérifier le résultat avant.',
                confirmer: 'Recalibrer' } })
            .afterClosed().subscribe((ok: string | undefined) => { if (ok !== undefined) this.lancer(false); });
    }

    private lancer(simulation: boolean): void {
        this.enCours.set(true);
        this.erreur.set(null);
        this.api.recalibrer(simulation).subscribe({
            next: r => {
                this.bilan.set(r);
                this.enCours.set(false);
                this.notif.info(simulation ? 'Simulation terminée.' : 'Recalibrage appliqué.');
            },
            error: e => { this.erreur.set(enErreurApi(e)); this.enCours.set(false); },
        });
    }
}