import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

export interface ConfirmationData { titre: string; message: string; confirmer: string; avecMotif?: boolean }

/** Ferme avec le motif (chaîne, éventuellement vide) si confirmé, sinon undefined. */
@Component({
  selector: 'app-confirmation-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ data.titre }}</h2>
    <mat-dialog-content>
      <p>{{ data.message }}</p>
      @if (data.avecMotif) {
        <mat-form-field appearance="outline" class="plein">
          <mat-label>Motif (facultatif)</mat-label>
          <textarea matInput rows="2" [formControl]="motif"></textarea>
          <mat-hint align="end">{{ motif.value.length }}/500</mat-hint>
        </mat-form-field>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close>Annuler</button>
      <button mat-flat-button [disabled]="motif.invalid" (click)="ref.close(motif.value.trim())">{{ data.confirmer }}</button>
    </mat-dialog-actions>`,
  styles: `.plein { width:100%; min-width:320px; }`,
})
export class ConfirmationDialog {
  protected readonly data = inject<ConfirmationData>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef<ConfirmationDialog, string>);
  protected readonly motif = new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] });
}
