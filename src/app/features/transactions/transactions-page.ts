import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { formaterPourcentage, libelle } from '../../core/format';
import { PageResponse, StatutTransaction, TransactionResponse } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { TransactionService } from '../../core/services';
import { XofPipe } from '../../core/xof.pipe';
import { ConfirmationDialog } from '../../shared/confirmation-dialog';
import { Chargement, ErreurPanneau, EtatVide } from '../../shared/ui';
import { TransactionFormDialog } from './transaction-form-dialog';

type Action = 'conclure' | 'valider' | 'annuler';

const STATUTS: StatutTransaction[] = ['EN_COURS', 'CONCLUE', 'VALIDEE', 'ANNULEE'];

@Component({
    selector: 'app-transactions-page',
    imports: [DatePipe, XofPipe, MatTableModule, MatPaginatorModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatSelectModule, Chargement, EtatVide, ErreurPanneau],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="page-entete">
            <div>
                <h1>Transactions</h1>
                <p>Ventes réelles de l’agence. Seule une transaction <strong>validée</strong> alimente la comparaison de marché et l’apprentissage continu.</p>
            </div>
            <button mat-flat-button (click)="ouvrirCreation()"><mat-icon>add</mat-icon> Nouvelle transaction</button>
        </div>

        <div class="carte">
            <div class="ligne filtres">
                <mat-form-field><mat-label>Statut</mat-label>
                    <mat-select [value]="filtre()" (selectionChange)="changerFiltre($event.value)">
                        <mat-option [value]="null">Tous les statuts</mat-option>
                        @for (s of statuts; track s) { <mat-option [value]="s">{{ lib(s) }}</mat-option> }
                    </mat-select></mat-form-field>
            </div>

            @if (erreur()) {
                <app-erreur-panneau [erreur]="erreur()" />
            }
            @else if (chargement() && !donnees()) {
                <app-chargement [nombre]="6" />
            }
            @else {
                @if (donnees(); as d) {
                    @if (d.contenu.length === 0) {
                        <app-etat-vide icone="receipt_long" titre="Aucune transaction"
                                       message="Saisissez une vente réelle pour alimenter l’apprentissage continu.">
                            <button mat-flat-button (click)="ouvrirCreation()"><mat-icon>add</mat-icon> Saisir une transaction</button>
                        </app-etat-vide>
                    } @else {
                        <div class="table-defilante">
                            <table mat-table [dataSource]="d.contenu">
                                <ng-container matColumnDef="bien"><th mat-header-cell *matHeaderCellDef>Bien</th>
                                    <td mat-cell *matCellDef="let t"><strong>#{{ t.bienId }}</strong> <span class="puce">{{ lib(t.nature) }}</span><br>
                                        <span class="discret">{{ t.quartier?.libelle ?? '—' }}</span></td></ng-container>
                                <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Date</th>
                                    <td mat-cell *matCellDef="let t">{{ t.dateTransaction | date:'dd/MM/yyyy' }}</td></ng-container>
                                <ng-container matColumnDef="prix"><th mat-header-cell *matHeaderCellDef>Prix de vente</th>
                                    <td mat-cell *matCellDef="let t" class="montant"><strong>{{ t.prixVenteEffectif | xof }}</strong>
                                        @if (t.loyerMensuelConstate) { <br><span class="discret">Loyer : {{ t.loyerMensuelConstate | xof }}/mois</span> }</td></ng-container>
                                <ng-container matColumnDef="estimation"><th mat-header-cell *matHeaderCellDef>Estimation préalable</th>
                                    <td mat-cell *matCellDef="let t" class="montant">
                                        @if (t.prixCentralEstime != null) {
                                            {{ t.prixCentralEstime | xof }}<br><span class="discret">Écart : {{ ecart(t.ecartRelatif) }}</span>
                                        } @else { <span class="discret">—</span> }</td></ng-container>
                                <ng-container matColumnDef="statut"><th mat-header-cell *matHeaderCellDef>Statut</th>
                                    <td mat-cell *matCellDef="let t">
                                        <span class="puce" [class.ok]="t.statut === 'VALIDEE'" [class.alerte]="t.statut === 'CONCLUE'" [class.info]="t.statut === 'EN_COURS'">{{ lib(t.statut) }}</span>
                                        @if (t.integreApprentissage || t.integreCout) { <br><span class="discret">Intégrée à l’apprentissage</span> }
                                        @else if (t.validePar) { <br><span class="discret">Par {{ t.validePar }}</span> }</td></ng-container>
                                <ng-container matColumnDef="actions" stickyEnd><th mat-header-cell *matHeaderCellDef></th>
                                    <td mat-cell *matCellDef="let t">
                                        @if (t.statut === 'EN_COURS') { <button mat-button (click)="agir('conclure', t)">Conclure</button> }
                                        @if (t.statut === 'CONCLUE') { <button mat-button (click)="agir('valider', t)">Valider</button> }
                                        @if (t.statut !== 'ANNULEE' && !t.integreApprentissage && !t.integreCout) { <button mat-button (click)="agir('annuler', t)">Annuler</button> }
                                    </td></ng-container>
                                <tr mat-header-row *matHeaderRowDef="colonnes"></tr>
                                <tr mat-row *matRowDef="let row; columns: colonnes" [class.inactif]="row.statut === 'ANNULEE'"></tr>
                            </table>
                        </div>
                        <mat-paginator [length]="d.totalElements" [pageSize]="taille" [pageIndex]="d.page" [pageSizeOptions]="[10, 20, 50]" (page)="changerPage($event)" />
                    }
                }
            }
        </div>`,
    styles: `.filtres { margin-bottom: 4px; }`,
})
export class TransactionsPage {
    private readonly api = inject(TransactionService);
    private readonly dialog = inject(MatDialog);
    private readonly notif = inject(NotificationService);

    protected readonly statuts = STATUTS;
    protected readonly colonnes = ['bien', 'date', 'prix', 'estimation', 'statut', 'actions'];
    protected readonly filtre = signal<StatutTransaction | null>(null);
    protected readonly donnees = signal<PageResponse<TransactionResponse> | null>(null);
    protected readonly chargement = signal(true);
    protected readonly erreur = signal<ErreurApi | null>(null);
    protected taille = 10;
    private pageCourante = 0;
    protected readonly lib = libelle;

    constructor() { this.charger(); }

    protected changerFiltre(statut: StatutTransaction | null): void {
        this.filtre.set(statut);
        this.pageCourante = 0;
        this.charger();
    }

    protected changerPage(e: PageEvent): void {
        this.taille = e.pageSize;
        this.pageCourante = e.pageIndex;
        this.charger();
    }

    protected ecart(fraction: number | null): string {
        if (fraction == null) return '—';
        return (fraction > 0 ? '+' : '') + formaterPourcentage(fraction);
    }

    protected ouvrirCreation(): void {
        this.dialog.open(TransactionFormDialog, { maxWidth: '95vw' }).afterClosed()
            .subscribe((creee: TransactionResponse | undefined) => {
                if (creee) { this.notif.info('Transaction enregistrée (en cours).'); this.charger(); }
            });
    }

    protected agir(action: Action, t: TransactionResponse): void {
        if (action === 'conclure') {
            this.executer(this.api.conclure(t.id), 'Transaction conclue.');
            return;
        }
        const valider = action === 'valider';
        this.dialog.open(ConfirmationDialog, { data: {
                titre: valider ? 'Valider cette vente ?' : 'Annuler cette transaction ?',
                message: valider
                    ? 'Une fois validée, la vente alimente la comparaison de marché et l’apprentissage continu. Vérifiez le prix et la date avant de confirmer.'
                    : 'La transaction ne sera plus prise en compte. Rien n’est supprimé.',
                confirmer: valider ? 'Valider' : 'Annuler la transaction' } })
            .afterClosed().subscribe((ok: string | undefined) => {
            if (ok === undefined) return;
            this.executer(valider ? this.api.valider(t.id) : this.api.annuler(t.id),
                valider ? 'Transaction validée.' : 'Transaction annulée.');
        });
    }

    private executer(appel: ReturnType<TransactionService['conclure']>, succes: string): void {
        appel.subscribe({
            next: () => { this.notif.info(succes); this.charger(); },
            error: e => this.notif.erreur(e),
        });
    }

    private charger(): void {
        this.chargement.set(true);
        this.api.lister(this.filtre(), this.pageCourante, this.taille).subscribe({
            next: p => { this.donnees.set(p); this.erreur.set(null); this.chargement.set(false); },
            error: e => { this.erreur.set(enErreurApi(e)); this.chargement.set(false); },
        });
    }
}