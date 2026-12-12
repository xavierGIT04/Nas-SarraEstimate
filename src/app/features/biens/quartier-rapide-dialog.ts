import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { ParametreResponse } from '../../core/models';
import { BienService } from '../../core/services';
import { ErreurPanneau } from '../../shared/ui';
import {MontantInput} from "../../core/montant-input";

/** Création rapide d'un quartier inconnu : libellé + prix de base initial (marqué « provisoire » par le backend). */
@Component({
  selector: 'app-quartier-rapide-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule, ErreurPanneau, MontantInput],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Nouveau quartier</h2>
    <mat-dialog-content>
      <p class="discret">Le prix de base saisi sera marqué « provisoire » (confiance réduite) jusqu’à confirmation dans le paramétrage.</p>
      <p><strong>Ville :</strong> {{ data.ville }}</p>
      <form [formGroup]="form" class="f" id="form-quartier" (ngSubmit)="envoyer()">
        <mat-form-field><mat-label>Nom du quartier</mat-label><input matInput formControlName="libelle" maxlength="150" />
          @if (form.controls.libelle.hasError('required')) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
        <mat-form-field><mat-label>Prix de base du terrain nu (XOF/m²)</mat-label>
          <input matInput type="text" inputmode="decimal" montant formControlName="prix" />
          @if (form.controls.prix.invalid) { <mat-error>Indiquez un prix strictement positif.</mat-error> }</mat-form-field>
      </form>
      <app-erreur-panneau [erreur]="erreur()" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="envoi()">Annuler</button>
      <button mat-flat-button type="submit" form="form-quartier" [disabled]="envoi()">@if (envoi()) { <mat-spinner diameter="18" /> } @else { Créer }</button>
    </mat-dialog-actions>`,
  styles: `.f { display:grid; gap:16px; padding-top:8px; min-width:min(420px, 80vw); }`,
})
export class QuartierRapideDialog {
  private readonly api = inject(BienService);
  private readonly ref = inject(MatDialogRef<QuartierRapideDialog, ParametreResponse>);
  protected readonly data = inject<{ libelle: string; villeId: number; ville: string }>(MAT_DIALOG_DATA);
  protected readonly envoi = signal(false);
  protected readonly erreur = signal<ErreurApi | null>(null);
  protected readonly form = new FormGroup({
    libelle: new FormControl(this.data.libelle, { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/)] }),
    prix: new FormControl<number | null>(null, { validators: [Validators.required, (c) => ((c.value ?? 0) > 0 ? null : { positif: true })] }),
  });

  protected envoyer(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.envoi.set(true);
      this.api.creerQuartier({ villeId: this.data.villeId, libelle: this.form.controls.libelle.value.trim(), prixBaseTerrainM2: this.form.controls.prix.value! }).subscribe({
      next: r => this.ref.close(r),
      error: e => { this.erreur.set(enErreurApi(e)); this.envoi.set(false); },
    });
  }
}
