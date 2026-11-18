import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { IdentiteService } from '../core/identite.service';

@Component({
  selector: 'app-identite-dialog',
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Qui êtes-vous ?</h2>
    <mat-dialog-content>
      <p>Votre nom est enregistré avec chaque modification de paramètre et chaque estimation. Il n’est pas vérifié : l’authentification viendra avec le CRM.</p>
      <mat-form-field appearance="outline" class="plein">
        <mat-label>Nom de l’agent</mat-label>
        <input matInput [formControl]="nom" maxlength="120" (keydown.enter)="valider()" autofocus />
        @if (nom.hasError('required')) { <mat-error>Le nom est obligatoire.</mat-error> }
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-flat-button [disabled]="nom.invalid" (click)="valider()">Continuer</button>
    </mat-dialog-actions>`,
  styles: `.plein { width:100%; min-width:320px; }`,
})
export class IdentiteDialog {
  private readonly identite = inject(IdentiteService);
  private readonly ref = inject(MatDialogRef<IdentiteDialog>);
  protected readonly nom = new FormControl(this.identite.nom() ?? '', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/)] });
  protected valider(): void {
    if (this.nom.invalid) return;
    this.identite.definir(this.nom.value);
    this.ref.close();
  }
}
