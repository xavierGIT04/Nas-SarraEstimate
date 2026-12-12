import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { forkJoin } from 'rxjs';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { libelle } from '../../core/format';
import { AnnonceMarcheResponse, ParametreResponse, ResultatSynchronisation } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { AnnonceService, ParametrageService } from '../../core/services';
import { XofPipe } from '../../core/xof.pipe';
import { ConfirmationDialog } from '../../shared/confirmation-dialog';
import { Chargement, ErreurPanneau, EtatVide } from '../../shared/ui';
import { AnnonceFormDialog } from './annonce-form-dialog';
import { NombrePipe } from '../../core/nombre.pipe';

@Component({
    selector: 'app-annonces-page',
    imports: [
        DatePipe,
        XofPipe,
        MatTableModule,
        MatButtonModule,
        MatIconModule,
        MatFormFieldModule,
        MatSelectModule,
        MatSlideToggleModule,
        MatTooltipModule,
        MatProgressSpinnerModule,
        Chargement,
        EtatVide,
        ErreurPanneau,
        NombrePipe,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <div class="page-entete">
      <div><h1>Annonces de marché</h1><p>Comparables utilisés par les méthodes « comparaison de marché » et « capitalisation » : catalogue de l’agence et saisies des agents.</p></div>
      <div class="ligne">
        <button mat-stroked-button (click)="synchroniser()" [disabled]="synchro()"><mat-icon>sync</mat-icon> Actualiser le catalogue</button>
        <button mat-flat-button (click)="ouvrir(null)" [disabled]="!quartiers()"><mat-icon>add</mat-icon> Nouvelle annonce</button>
      </div>
    </div>

    @if (bilan(); as b) {
      <div class="bilan" [class.echec]="b.statut === 'ECHEC'" role="status">
        <mat-icon>{{ b.statut === 'ECHEC' ? 'cloud_off' : 'check_circle' }}</mat-icon>
        <div><strong>{{ b.message }}</strong>
          @if (b.statut === 'ACTUALISEE') { <div class="discret">{{ b.annoncesLues }} lues · {{ b.annoncesRetenues }} retenues · {{ b.annoncesDesactivees }} désactivées</div> }</div>
      </div>
    }

    <div class="carte">
      <div class="ligne filtres">
        <mat-form-field><mat-label>Quartier</mat-label>
          <mat-select [value]="quartierId()" (selectionChange)="quartierId.set($event.value); charger()">
            <mat-option [value]="null">Tous les quartiers</mat-option>
            @for (q of quartiers() ?? []; track q.id) { <mat-option [value]="q.id">{{ q.valeurs['libelle'] }} ({{ q.valeurs['ville'] }})</mat-option> }
          </mat-select></mat-form-field>
        <mat-slide-toggle [checked]="actifsSeulement()" (change)="actifsSeulement.set($event.checked); charger()">Annonces actives seulement</mat-slide-toggle>
      </div>

      @if (erreur()) { <app-erreur-panneau [erreur]="erreur()" /> }
      @else if (chargement()) { <app-chargement [nombre]="6" /> }
      @else if (annonces().length === 0) {
        <app-etat-vide icone="campaign" titre="Aucune annonce" message="Actualisez le catalogue de l’agence ou saisissez une annonce trouvée lors de vos recherches.">
          <button mat-stroked-button (click)="synchroniser()" [disabled]="synchro()">Actualiser le catalogue</button>
        </app-etat-vide>
      } @else {
        <div class="table-defilante">
          <table mat-table [dataSource]="annonces()">
            <ng-container matColumnDef="annonce"><th mat-header-cell *matHeaderCellDef>Annonce</th>
              <td mat-cell *matCellDef="let a"><strong>{{ a.titre ?? 'Sans titre' }}</strong><br>
                <span class="discret">{{ a.source }}</span>
                @if (a.urlSource) { <a [href]="a.urlSource" target="_blank" rel="noopener noreferrer" aria-label="Ouvrir l’annonce d’origine"><mat-icon class="lien">open_in_new</mat-icon></a> }</td></ng-container>
            <ng-container matColumnDef="type"><th mat-header-cell *matHeaderCellDef>Type</th>
              <td mat-cell *matCellDef="let a"><span class="puce info">{{ lib(a.typeAnnonce) }}</span> <span class="puce">{{ lib(a.nature) }}</span></td></ng-container>
            <ng-container matColumnDef="quartier"><th mat-header-cell *matHeaderCellDef>Quartier</th>
              <td mat-cell *matCellDef="let a">@if (a.quartier) { {{ a.quartier }} } @else { <span class="puce alerte" [matTooltip]="'Titre lu : ' + (a.quartierBrut ?? '—') + '. Ajoutez cette localité dans le champ « Localités » du quartier concerné pour que l’annonce soit utilisée.'">Quartier non identifié</span> }</td></ng-container>
            <ng-container matColumnDef="montant"><th mat-header-cell *matHeaderCellDef>Montant</th>
              <td mat-cell *matCellDef="let a" class="montant"><strong>{{ a.montant | xof }}</strong>
                @if (a.typeAnnonce === 'LOCATION') { <br><span class="discret">{{ lib(a.periodicite ?? '') }}@if (a.meuble === true) { · meublé } @else if (a.meuble === false) { · non meublé }</span> }
                @else if (a.prixAuM2) { <br><span class="discret">{{ a.prixAuM2 | xof }}/m²</span> }</td></ng-container>
            <ng-container matColumnDef="surface"><th mat-header-cell *matHeaderCellDef>Surfaces</th>
              <td mat-cell *matCellDef="let a" class="montant">{{ (a.surfaceTerrainM2)? (a.surfaceTerrainM2 | nombre) + ' m² de parcelle' : '—' }}@if (a.surfaceBatieM2) { <br>{{ a.surfaceBatieM2 | nombre }} m² habitables }</td></ng-container>
            <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Vérifiée le</th>
              <td mat-cell *matCellDef="let a">{{ a.dateCollecte | date:'dd/MM/yyyy' }}<br><span class="discret">{{ a.origine === 'SAISIE_AGENT' ? 'Saisie · ' + (a.saisiePar ?? '') : 'Catalogue' }}</span></td></ng-container>
            <ng-container matColumnDef="actions" stickyEnd><th mat-header-cell *matHeaderCellDef></th>
              <td mat-cell *matCellDef="let a">
                @if (a.origine === 'SAISIE_AGENT') { <button mat-icon-button matTooltip="Corriger" aria-label="Corriger" (click)="ouvrir(a)"><mat-icon>edit</mat-icon></button> }
                @if (a.actif) { <button mat-icon-button matTooltip="Désactiver" aria-label="Désactiver" (click)="desactiver(a)"><mat-icon>visibility_off</mat-icon></button> }
                @else { <span class="puce">Inactive</span> }</td></ng-container>
            <tr mat-header-row *matHeaderRowDef="colonnes"></tr>
            <tr mat-row *matRowDef="let row; columns: colonnes" [class.inactif]="!row.actif"></tr>
          </table>
        </div>
      }
    </div>`,
    styles: `
    .filtres { margin-bottom:12px; } .lien { font-size:16px; width:16px; height:16px; vertical-align:middle; margin-left:4px; }
    .bilan { display:flex; gap:12px; align-items:center; padding:14px 18px; margin-bottom:20px; border-radius:16px; background:#e9f6ef; color:#14532d; }
    .bilan.echec { background:#fdf0d5; color:#7a4a00; }`,
})
export class AnnoncesPage {
    private readonly api = inject(AnnonceService);
    private readonly parametres = inject(ParametrageService);
    private readonly dialog = inject(MatDialog);
    private readonly notif = inject(NotificationService);

    protected readonly annonces = signal<AnnonceMarcheResponse[]>([]);
    protected readonly quartiers = signal<ParametreResponse[] | null>(null);
    private typesBien: ParametreResponse[] = [];
    protected readonly quartierId = signal<number | null>(null);
    protected readonly actifsSeulement = signal(true);
    protected readonly chargement = signal(true);
    protected readonly synchro = signal(false);
    protected readonly bilan = signal<ResultatSynchronisation | null>(null);
    protected readonly erreur = signal<ErreurApi | null>(null);
    protected readonly colonnes = ['annonce', 'type', 'quartier', 'montant', 'surface', 'date', 'actions'];
    protected readonly lib = libelle;

    constructor() {
        forkJoin({ q: this.parametres.lister('quartiers', true), t: this.parametres.lister('types-bien', true) })
            .subscribe({ next: ({ q, t }) => { this.quartiers.set(q); this.typesBien = t; }, error: e => this.notif.erreur(e) });
        this.charger();
    }

    protected charger(): void {
        this.chargement.set(true);
        this.api.lister(this.quartierId(), this.actifsSeulement()).subscribe({
            next: a => { this.annonces.set(a); this.erreur.set(null); this.chargement.set(false); },
            error: e => { this.erreur.set(enErreurApi(e)); this.chargement.set(false); },
        });
    }

    protected synchroniser(): void {
        this.synchro.set(true);
        this.api.synchroniser().subscribe({
            next: r => { this.bilan.set(r); this.synchro.set(false); this.charger(); },
            error: e => { this.notif.erreur(e); this.synchro.set(false); },
        });
    }

    protected ouvrir(annonce: AnnonceMarcheResponse | null): void {
        this.dialog.open(AnnonceFormDialog, { data: { annonce, quartiers: this.quartiers() ?? [], typesBien: this.typesBien }, maxWidth: '95vw' })
            .afterClosed().subscribe((r: AnnonceMarcheResponse | undefined) => { if (r) { this.notif.info(annonce ? 'Annonce corrigée.' : 'Annonce enregistrée.'); this.charger(); } });
    }

    protected desactiver(a: AnnonceMarcheResponse): void {
        this.dialog.open(ConfirmationDialog, { data: { titre: 'Désactiver cette annonce ?', confirmer: 'Désactiver',
                message: 'Elle sortira des comparaisons. Rien n’est supprimé.' } }).afterClosed().subscribe((ok: string | undefined) => {
            if (ok === undefined) return;
            this.api.desactiver(a.id).subscribe({ next: () => { this.notif.info('Annonce désactivée.'); this.charger(); }, error: e => this.notif.erreur(e) });
        });
    }
}
