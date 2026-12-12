import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { libelle } from '../../core/format';
import { BienResume, PageResponse } from '../../core/models';
import { BienService } from '../../core/services';
import { Chargement, ErreurPanneau, EtatVide } from '../../shared/ui';
import {NombrePipe} from "../../core/nombre.pipe";

@Component({
  selector: 'app-biens-liste-page',
    imports: [DatePipe, RouterLink, MatTableModule, MatPaginatorModule, MatButtonModule, MatIconModule, Chargement, EtatVide, ErreurPanneau, NombrePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-entete">
      <div><h1>Biens et estimations</h1><p>Biens saisis par les agents. Ouvrez un bien pour lancer une estimation ou consulter son historique.</p></div>
      <a mat-flat-button routerLink="/biens/nouveau"><mat-icon>add_home</mat-icon> Nouveau bien</a>
    </div>
    <div class="carte">
      @if (erreur()) { <app-erreur-panneau [erreur]="erreur()" /> }
      @else if (chargement() && !page()) { <app-chargement [nombre]="6" /> }
      @else {
        @if(page(); as p){
            @if (p.contenu.length === 0) {
                <app-etat-vide icone="home_work" titre="Aucun bien enregistré"
                               message="Saisissez un premier bien (terrain nu ou bâti) pour lancer une estimation de bout en bout.">
                    <a mat-flat-button routerLink="/biens/nouveau"><mat-icon>add_home</mat-icon> Saisir un bien</a>
                </app-etat-vide>
            } @else {
                <div class="table-defilante">
                    <table mat-table [dataSource]="p.contenu">
                        <ng-container matColumnDef="nature"><th mat-header-cell *matHeaderCellDef>Nature</th>
                            <td mat-cell *matCellDef="let b"><span class="puce info">{{ lib(b.nature) }}</span></td></ng-container>
                        <ng-container matColumnDef="quartier"><th mat-header-cell *matHeaderCellDef>Quartier</th>
                            <td mat-cell *matCellDef="let b">
                                <strong>{{ b.quartier?.libelle ?? '—' }}</strong>
                                @if (b.ville) {
                                    <br><span class="discret">{{ b.ville.libelle }}</span>
                                }
                            </td>
                        </ng-container>
                        <ng-container matColumnDef="adresse"><th mat-header-cell *matHeaderCellDef>Adresse</th>
                            <td mat-cell *matCellDef="let b">{{ b.adresse ?? '—' }}</td></ng-container>
                        <ng-container matColumnDef="surface"><th mat-header-cell *matHeaderCellDef>Surface du terrain</th>
                            <td mat-cell *matCellDef="let b" class="montant">{{ b.surfaceTerrainM2 | nombre }} m²</td></ng-container>
                        <ng-container matColumnDef="date"><th mat-header-cell *matHeaderCellDef>Saisi le</th>
                            <td mat-cell *matCellDef="let b">{{ b.dateCreation | date:'dd MMM yyyy':'':'fr' }}</td></ng-container>
                        <ng-container matColumnDef="ouvrir"><th mat-header-cell *matHeaderCellDef></th>
                            <td mat-cell *matCellDef="let b"><mat-icon class="discret">chevron_right</mat-icon></td></ng-container>
                        <tr mat-header-row *matHeaderRowDef="colonnes"></tr>
                        <tr mat-row *matRowDef="let row; columns: colonnes" class="ligne-cliquable" tabindex="0"
                            (click)="ouvrir(row)" (keydown.enter)="ouvrir(row)"></tr>
                    </table>
                </div>
                <mat-paginator [length]="p.totalElements" [pageSize]="taille" [pageIndex]="p.page" [pageSizeOptions]="[10, 20, 50]" (page)="changer($event)" />
            }
        }
       
      }
    </div>`,
})
export class BiensListePage {
  private readonly api = inject(BienService);
  private readonly router = inject(Router);
  protected readonly page = signal<PageResponse<BienResume> | null>(null);
  protected readonly chargement = signal(true);
  protected readonly erreur = signal<ErreurApi | null>(null);
  protected taille = 10;
  protected readonly colonnes = ['nature', 'quartier', 'adresse', 'surface', 'date', 'ouvrir'];
  protected readonly lib = libelle;

  constructor() { this.charger(0); }
  protected changer(e: PageEvent): void { this.taille = e.pageSize; this.charger(e.pageIndex); }
  protected ouvrir(b: BienResume): void { this.router.navigate(['/biens', b.id]); }

  private charger(page: number): void {
    this.chargement.set(true);
    this.api.lister(page, this.taille).subscribe({
      next: p => { this.page.set(p); this.erreur.set(null); this.chargement.set(false); },
      error: e => { this.erreur.set(enErreurApi(e)); this.chargement.set(false); },
    });
  }
}
