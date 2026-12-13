import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { libelle } from '../../core/format';
import { ParametreResponse, VenteMarcheResponse } from '../../core/models';
import { NombrePipe } from '../../core/nombre.pipe';
import { NotificationService } from '../../core/notification.service';
import { ParametrageService, VenteMarcheService } from '../../core/services';
import { XofPipe } from '../../core/xof.pipe';
import { ConfirmationDialog } from '../../shared/confirmation-dialog';
import { Chargement, ErreurPanneau, EtatVide } from '../../shared/ui';
import { VenteFormDialog } from './vente-form-dialog';
import {forkJoin} from "rxjs";

@Component({
    selector: 'app-ventes-page',
    imports: [DatePipe, XofPipe, NombrePipe, MatTableModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatSelectModule,
        MatSlideToggleModule, MatTooltipModule, Chargement, EtatVide, ErreurPanneau],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <div class="page-entete">
      <div><h1>Ventes du marché</h1>
        <p>Ventes réellement conclues, relevées hors de l’agence. Elles servent de comparables à la méthode « comparaison de marché » et à la correction du biais prix demandé / prix réel. Seules les ventes assez vérifiées sont utilisées dans les calculs.</p></div>
      <button mat-flat-button (click)="ouvrir(null)" [disabled]="!quartiers()"><mat-icon>add</mat-icon> Nouvelle vente</button>
    </div>
    <div class="carte">
      <div class="ligne filtres">
        <mat-form-field><mat-label>Quartier</mat-label>
          <mat-select [value]="quartierId()" (selectionChange)="quartierId.set($event.value); charger()">
            <mat-option [value]="null">Tous les quartiers</mat-option>
            @for (q of quartiers() ?? []; track q.id) { <mat-option [value]="q.id">{{ q.valeurs['libelle'] }} ({{ q.valeurs['ville'] }})</mat-option> }
          </mat-select></mat-form-field>
        <mat-slide-toggle [checked]="actifsSeulement()" (change)="actifsSeulement.set($event.checked); charger()">Ventes actives seulement</mat-slide-toggle>
      </div>

      @if (erreur()) { <app-erreur-panneau [erreur]="erreur()" /> }
      @else if (chargement()) { <app-chargement [nombre]="6" /> }
      @else if (ventes().length === 0) {
        <app-etat-vide icone="sell" titre="Aucune vente" message="Saisissez les ventes réelles que vous avez pu relever (acte, notaire, partenaire, agent de terrain).">
          <button mat-flat-button (click)="ouvrir(null)" [disabled]="!quartiers()">Saisir une vente</button>
        </app-etat-vide>
      } @else {
        <div class="table-defilante">
          <table mat-table [dataSource]="ventes()">
            <ng-container matColumnDef="vente"><th mat-header-cell *matHeaderCellDef>Vente</th>
              <td mat-cell *matCellDef="let v"><strong>{{ v.quartier }}</strong> <span class="puce">{{ lib(v.nature) }}</span><br>
                <span class="discret">{{ v.ville ?? '—' }}</span></td></ng-container>
            <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Date</th>
              <td mat-cell *matCellDef="let v">{{ v.dateVente | date:'dd/MM/yyyy' }}</td></ng-container>
            <ng-container matColumnDef="prix"><th mat-header-cell *matHeaderCellDef>Prix</th>
              <td mat-cell *matCellDef="let v" class="montant"><strong>{{ v.prix | xof }}</strong>
                @if (v.prixAuM2) { <br><span class="discret">{{ v.prixAuM2 | xof }}/m²</span> }
                <br><span class="puce" [class.alerte]="v.typePrix === 'DECLARE'" [class.ok]="v.typePrix === 'CONSTATE'">{{ lib(v.typePrix) }}</span></td></ng-container>
            <ng-container matColumnDef="surface"><th mat-header-cell *matHeaderCellDef>Surfaces</th>
              <td mat-cell *matCellDef="let v" class="montant">{{ v.surfaceTerrainM2 | nombre }} m² de parcelle
                @if (v.surfaceBatieM2) { <br>{{ v.surfaceBatieM2 | nombre }} m² habitables }</td></ng-container>
            <ng-container matColumnDef="source"><th mat-header-cell *matHeaderCellDef>Source</th>
              <td mat-cell *matCellDef="let v">{{ lib(v.typeSource) }}@if (v.libelleSource) { · {{ v.libelleSource }} }<br>
                <span class="puce" [class.info]="v.verification !== 'NON_VERIFIEE'" [class.alerte]="v.verification === 'NON_VERIFIEE'"
                      [matTooltip]="v.verification === 'NON_VERIFIEE' ? 'Ignorée des calculs tant que le niveau minimal paramétré est supérieur.' : ''">{{ lib(v.verification) }}</span>
                <br><span class="discret">Saisie : {{ v.saisiePar ?? '—' }}</span></td></ng-container>
            <ng-container matColumnDef="actions" stickyEnd><th mat-header-cell *matHeaderCellDef></th>
              <td mat-cell *matCellDef="let v">
                  @if (!v.integreApprentissage) {
                      <button mat-icon-button matTooltip="Corriger" aria-label="Corriger" (click)="ouvrir(v)"><mat-icon>edit</mat-icon></button>
                      @if (v.actif) { <button mat-icon-button matTooltip="Désactiver" aria-label="Désactiver" (click)="desactiver(v)"><mat-icon>visibility_off</mat-icon></button> }
                      @else { <span class="puce">Inactive</span> }
                  } @else {
                      <span class="puce info">Intégrée à l’apprentissage</span>
                  }
              </td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="colonnes"></tr>
            <tr mat-row *matRowDef="let row; columns: colonnes" [class.inactif]="!row.actif"></tr>
          </table>
        </div>
      }
    </div>`,
    styles: `.filtres { margin-bottom:12px; }`,
})
export class VentesPage {
    private readonly api = inject(VenteMarcheService);
    private readonly parametres = inject(ParametrageService);
    private readonly dialog = inject(MatDialog);
    private readonly notif = inject(NotificationService);

    protected readonly ventes = signal<VenteMarcheResponse[]>([]);
    protected readonly quartiers = signal<ParametreResponse[] | null>(null);
    protected readonly voies = signal<ParametreResponse[] | null>(null);
    protected readonly topographies = signal<ParametreResponse[] | null>(null);
    protected readonly statuts = signal<ParametreResponse[] | null>(null);
    protected readonly quartierId = signal<number | null>(null);
    protected readonly actifsSeulement = signal(true);
    protected readonly chargement = signal(true);
    protected readonly erreur = signal<ErreurApi | null>(null);
    protected readonly colonnes = ['vente', 'date', 'prix', 'surface', 'source', 'actions'];
    protected readonly lib = libelle;

    constructor() {
        forkJoin({ q: this.parametres.lister('quartiers', true), v: this.parametres.lister('types-voie', true),
            t: this.parametres.lister('topographies', true), s: this.parametres.lister('statuts-juridiques', true) })
            .subscribe({ next: ({ q, v, t, s }) => { this.quartiers.set(q); this.voies.set(v); this.topographies.set(t); this.statuts.set(s); },
                error: e => this.notif.erreur(e) });
        this.charger();
    }

    protected charger(): void {
        this.chargement.set(true);
        this.api.lister(this.quartierId(), this.actifsSeulement()).subscribe({
            next: v => { this.ventes.set(v); this.erreur.set(null); this.chargement.set(false); },
            error: e => { this.erreur.set(enErreurApi(e)); this.chargement.set(false); },
        });
    }

    protected ouvrir(vente: VenteMarcheResponse | null): void {
        this.dialog.open(
                VenteFormDialog, { data: {
                vente, quartiers: this.quartiers() ?? [],
                    voies: this.voies(), topographies: this.topographies(),
                    statuts: this.statuts()  }, maxWidth: '95vw' }
            )
            .afterClosed()
            .subscribe((r: VenteMarcheResponse | undefined) => {
                if (r) { this.notif.info(r.avertissement ?? (vente ? 'Vente corrigée.' : 'Vente enregistrée.')); this.charger(); }
        });
    }

    protected desactiver(v: VenteMarcheResponse): void {
        this.dialog.open(ConfirmationDialog, { data: { titre: 'Désactiver cette vente ?', confirmer: 'Désactiver',
                message: 'Elle sortira des comparaisons et de la correction. Rien n’est supprimé.' } })
            .afterClosed().subscribe((ok: string | undefined) => {
            if (ok === undefined) return;
            this.api.desactiver(v.id).subscribe({ next: () => { this.notif.info('Vente désactivée.'); this.charger(); }, error: e => this.notif.erreur(e) });
        });
    }
}