import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { libelle } from '../../core/format';
import { HistoriqueParametreResponse, PageResponse, ParametreResponse } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { ParametrageService } from '../../core/services';
import { ConfirmationDialog } from '../../shared/confirmation-dialog';
import { Chargement, ErreurPanneau, EtatVide } from '../../shared/ui';

/** Historique d'un paramètre (type + id renseignés) ou historique global (sans entrées). */
@Component({
  selector: 'app-historique-liste',
  imports: [DatePipe, MatTableModule, MatPaginatorModule, MatButtonModule, MatIconModule, MatTooltipModule, Chargement, EtatVide, ErreurPanneau],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (erreur()) { <app-erreur-panneau [erreur]="erreur()" /> }
    @else if (chargement() && !page()) { <app-chargement [nombre]="6" /> }
    @else if (page(); as p) {
      @if (p.contenu.length === 0) {
        <app-etat-vide icone="history" titre="Aucune modification enregistrée" message="Les créations, modifications et restaurations de paramètres apparaîtront ici." />
      } @else {
        <div class="table-defilante">
          <table mat-table [dataSource]="p.contenu">
            <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Date</th>
              <td mat-cell *matCellDef="let l" class="montant">{{ l.dateModification | date:'dd/MM/yyyy HH:mm' }}</td></ng-container>
            <ng-container matColumnDef="parametre"><th mat-header-cell *matHeaderCellDef>Paramètre</th>
              <td mat-cell *matCellDef="let l"><strong>{{ l.referenceParametre ?? '#' + l.idParametre }}</strong><br><span class="discret">{{ l.typeParametre }}</span></td></ng-container>
            <ng-container matColumnDef="operation"><th mat-header-cell *matHeaderCellDef>Opération</th>
              <td mat-cell *matCellDef="let l"><span class="puce" [class.alerte]="l.operation === 'DESACTIVATION'" [class.info]="l.operation === 'RESTAURATION'">{{ operations[l.operation] }}</span></td></ng-container>
            <ng-container matColumnDef="champ"><th mat-header-cell *matHeaderCellDef>Champ</th>
              <td mat-cell *matCellDef="let l">{{ l.champ ? lib(l.champ) : '—' }}</td></ng-container>
            <ng-container matColumnDef="valeurs"><th mat-header-cell *matHeaderCellDef>Valeur</th>
              <td mat-cell *matCellDef="let l" class="valeurs">
                @if (l.operation === 'CREATION') { <span class="discret">{{ l.nouvelleValeur }}</span> }
                @else { <span class="avant">{{ l.ancienneValeur ?? '∅' }}</span> <mat-icon class="fleche">arrow_forward</mat-icon> <strong>{{ l.nouvelleValeur ?? '∅' }}</strong> }
              </td></ng-container>
            <ng-container matColumnDef="auteur"><th mat-header-cell *matHeaderCellDef>Par</th>
              <td mat-cell *matCellDef="let l">{{ l.modifiePar }} @if (l.origine === 'APPRENTISSAGE') { <span class="puce info">Apprentissage</span> }</td></ng-container>
            <ng-container matColumnDef="motif"><th mat-header-cell *matHeaderCellDef>Motif</th>
              <td mat-cell *matCellDef="let l">{{ l.motif ?? '—' }}</td></ng-container>
            <ng-container matColumnDef="actions"><th mat-header-cell *matHeaderCellDef></th>
              <td mat-cell *matCellDef="let l">
                @if (restaurable(l)) {
                  <button mat-icon-button matTooltip="Rétablir l’ancienne valeur" aria-label="Rétablir l’ancienne valeur" (click)="restaurer(l)"><mat-icon>restore</mat-icon></button>
                }
              </td></ng-container>
            <tr mat-header-row *matHeaderRowDef="colonnes()"></tr>
            <tr mat-row *matRowDef="let row; columns: colonnes()"></tr>
          </table>
        </div>
        <mat-paginator [length]="p.totalElements" [pageSize]="taille" [pageIndex]="p.page" [pageSizeOptions]="[10, 20, 50]" (page)="changer($event)" />
      }
    }`,
  styles: `
    .valeurs { max-width:340px; word-break:break-word; } .avant { color:var(--mat-sys-on-surface-variant); text-decoration:line-through; }
    .fleche { font-size:16px; width:16px; height:16px; vertical-align:middle; color:var(--mat-sys-outline); }`,
})
export class HistoriqueListe implements OnInit {
  private readonly api = inject(ParametrageService);
  private readonly dialog = inject(MatDialog);
  private readonly notif = inject(NotificationService);

  readonly type = input<string | null>(null);
  readonly id = input<number | null>(null);
  readonly restaure = output<ParametreResponse>();

  protected readonly page = signal<PageResponse<HistoriqueParametreResponse> | null>(null);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal<ErreurApi | null>(null);
  protected taille = 10;
  protected readonly lib = libelle;
  protected readonly operations: Record<string, string> = { CREATION: 'Création', MODIFICATION: 'Modification', DESACTIVATION: 'Désactivation', RESTAURATION: 'Restauration' };
  protected colonnes(): string[] {
    return this.type()
      ? ['date', 'operation', 'champ', 'valeurs', 'auteur', 'motif', 'actions']
      : ['date', 'parametre', 'operation', 'champ', 'valeurs', 'auteur', 'motif', 'actions'];
  }

  ngOnInit(): void { this.charger(0); }

  protected changer(e: PageEvent): void { this.taille = e.pageSize; this.charger(e.pageIndex); }

  private charger(page: number): void {
    this.chargement.set(true);
    const t = this.type(), i = this.id();
    (t && i != null ? this.api.historique(t, i, page, this.taille) : this.api.historiqueGlobal(page, this.taille)).subscribe({
      next: p => { this.page.set(p); this.erreur.set(null); this.chargement.set(false); },
      error: e => { this.erreur.set(enErreurApi(e)); this.chargement.set(false); },
    });
  }

  protected restaurable(l: HistoriqueParametreResponse): boolean { return l.operation !== 'CREATION' && l.champ != null; }

  protected restaurer(l: HistoriqueParametreResponse): void {
    this.dialog.open(ConfirmationDialog, { data: {
      titre: 'Rétablir l’ancienne valeur ?',
      message: `Le champ « ${libelle(l.champ ?? '')} » de ${l.referenceParametre ?? '#' + l.idParametre} reprendra la valeur « ${l.ancienneValeur ?? '∅'} ». L’opération sera elle-même historisée.`,
      confirmer: 'Rétablir', avecMotif: true } }).afterClosed().subscribe((motif: string | undefined) => {
      if (motif === undefined) return;
      this.api.restaurer(l.id, motif || null).subscribe({
        next: r => { this.notif.info('Valeur rétablie.'); this.restaure.emit(r); this.charger(0); },
        error: e => this.notif.erreur(e),
      });
    });
  }
}
