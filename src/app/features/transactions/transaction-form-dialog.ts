import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { filter, switchMap, tap } from 'rxjs';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import {aujourdhuiIso, formaterNombre, formaterXof, libelle} from '../../core/format';
import { BienResume, EstimationResumeResponse, TransactionResponse } from '../../core/models';
import { BienService, TransactionService } from '../../core/services';
import { ErreurPanneau } from '../../shared/ui';
import {MontantInput} from "../../core/montant-input";
import {MatDatepicker, MatDatepickerInput, MatDatepickerToggle} from "@angular/material/datepicker";

const positif = (c: AbstractControl): ValidationErrors | null => (c.value == null || c.value === '' || Number(c.value) > 0 ? null : { positif: true });

/** Saisie d'une vente réelle (statut initial : en cours). Le backend refuse un doublon, un loyer sur un terrain, etc. */
@Component({
  selector: 'app-transactions-form-dialog',
    imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatProgressSpinnerModule, ErreurPanneau, MontantInput, MatDatepickerInput, MatDatepicker, MatDatepickerToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Nouvelle transaction</h2>
    <mat-dialog-content>
      <p class="discret">La vente est créée « en cours » : concluez-la puis validez-la pour qu’elle serve à l’apprentissage.</p>
      <form [formGroup]="form" class="f" id="form-transaction" (ngSubmit)="envoyer()">
        <mat-form-field class="large"><mat-label>Bien vendu</mat-label>
          <mat-select formControlName="bienId">
            @for (b of biens(); track b.id) { <mat-option [value]="b.id">{{ libelleBien(b) }}</mat-option> }
          </mat-select>
          <mat-hint>Les 100 biens les plus récents.</mat-hint>
          @if (form.controls.bienId.invalid && form.controls.bienId.touched) { <mat-error>Choisissez un bien.</mat-error> }</mat-form-field>

        <mat-form-field class="large"><mat-label>Estimation préalable (facultatif)</mat-label>
          <mat-select formControlName="estimationId">
            <mat-option [value]="null">Aucune</mat-option>
            @for (e of estimations(); track e.id) { <mat-option [value]="e.id">{{ libelleEstimation(e) }}</mat-option> }
          </mat-select>
          <mat-hint>Permet de mesurer l’écart entre l’estimation et le prix réel.</mat-hint></mat-form-field>

        <mat-form-field><mat-label>Prix de vente effectif (XOF)</mat-label>
          <input matInput type="text" inputmode="decimal" montant formControlName="prixVenteEffectif" />
          @if (form.controls.prixVenteEffectif.invalid && form.controls.prixVenteEffectif.touched) { <mat-error>Indiquez un prix strictement positif.</mat-error> }</mat-form-field>

        <mat-form-field><mat-label>Date de la transaction</mat-label>
          <input matInput [matDatepicker]="dp" [max]="aujourdhui" formControlName="dateTransaction" />
            <mat-datepicker-toggle matIconSuffix [for]="dp" /><mat-datepicker #dp />
          @if (form.controls.dateTransaction.invalid && form.controls.dateTransaction.touched) { <mat-error>Indiquez une date (pas dans le futur).</mat-error> }</mat-form-field>

        <mat-form-field class="large"><mat-label>Loyer mensuel constaté (XOF, facultatif)</mat-label>
          <input matInput type="text" inputmode="decimal" montant formControlName="loyerMensuelConstate" />
          <mat-hint>Bien bâti locatif ou commercial uniquement ; loyer mensuel non meublé.</mat-hint>
          @if (form.controls.loyerMensuelConstate.invalid) { <mat-error>Le loyer doit être strictement positif.</mat-error> }</mat-form-field>
      </form>
      <app-erreur-panneau [erreur]="erreur()" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="envoi()">Annuler</button>
      <button mat-flat-button type="submit" form="form-transaction" [disabled]="envoi()">@if (envoi()) { <mat-spinner diameter="18" /> } @else { Enregistrer }</button>
    </mat-dialog-actions>`,
  styles: `.f { display:grid; grid-template-columns:1fr 1fr; gap:16px; padding-top:8px; min-width:min(640px, 80vw); } .large { grid-column:1 / -1; }
    @media (max-width: 700px) { .f { grid-template-columns:1fr; min-width:0; } }`,
})
export class TransactionFormDialog {
  private readonly transactions = inject(TransactionService);
  private readonly biensApi = inject(BienService);
  private readonly ref = inject(MatDialogRef<TransactionFormDialog, TransactionResponse>);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly aujourdhui = aujourdhuiIso();
  protected readonly biens = signal<BienResume[]>([]);
  protected readonly estimations = signal<EstimationResumeResponse[]>([]);
  protected readonly envoi = signal(false);
  protected readonly erreur = signal<ErreurApi | null>(null);

  protected readonly form = new FormGroup({
    bienId: new FormControl<number | null>(null, Validators.required),
    estimationId: new FormControl<number | null>(null),
    prixVenteEffectif: new FormControl<number | null>(null, [Validators.required, positif]),
    loyerMensuelConstate: new FormControl<number | null>(null, [positif]),
    dateTransaction: new FormControl(this.aujourdhui, { nonNullable: true, validators: [Validators.required] }),
  });

  constructor() {
    this.biensApi.lister(0, 100).pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: p => this.biens.set(p.contenu), error: e => this.erreur.set(enErreurApi(e)) });

    // Quand le bien change, les estimations proposées sont rechargées (celles du bien choisi uniquement).
    this.form.controls.bienId.valueChanges.pipe(
      tap(() => { this.form.controls.estimationId.setValue(null); this.estimations.set([]); }),
      filter((id): id is number => id != null),
      switchMap(id => this.biensApi.historiqueEstimations(id)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({ next: l => this.estimations.set(l), error: e => this.erreur.set(enErreurApi(e)) });
  }

  protected libelleBien(b: BienResume): string {
    return `#${b.id} · ${libelle(b.nature)} · ${b.quartier?.libelle ?? '—'} · ${formaterNombre(b.surfaceTerrainM2)} m²`;
  }
  protected libelleEstimation(e: EstimationResumeResponse): string {
    return `#${e.id} · ${formaterXof(e.prixCentral)} · ${e.dateCreation.slice(0, 10)}`;
  }

  protected envoyer(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.envoi.set(true);
    this.erreur.set(null);
    this.transactions.creer({
      bienId: v.bienId!, estimationId: v.estimationId, prixVenteEffectif: v.prixVenteEffectif!,
      loyerMensuelConstate: v.loyerMensuelConstate, dateTransaction: v.dateTransaction,
    }).subscribe({
      next: r => this.ref.close(r),
      error: e => { this.erreur.set(enErreurApi(e)); this.envoi.set(false); },
    });
  }
}
