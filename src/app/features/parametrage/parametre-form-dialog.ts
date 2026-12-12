import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormRecord, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { libelle } from '../../core/format';
import { ChampDescription, ParametreResponse, TypeParametreResponse } from '../../core/models';
import { ParametrageService } from '../../core/services';
import { ErreurPanneau } from '../../shared/ui';

export interface ParametreFormData {
    definition: TypeParametreResponse;
    item: ParametreResponse | null;
    prefill?: Record<string, string>;
}

const NOMBRE = /^-?\d+([.,]\d+)?$/;

/** Formulaire généré à partir des définitions de champs (ChampDescription) : aucun écran codé en dur par type. */
@Component({
    selector: 'app-parametre-form-dialog',
    imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule,
        MatSlideToggleModule, MatProgressSpinnerModule, ErreurPanneau],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <h2 mat-dialog-title>{{ data.item ? 'Modifier' : 'Nouveau' }} · {{ titre }}</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="formulaire" (ngSubmit)="envoyer()" id="form-parametre">
        @for (c of champs; track c.nom) {
          @switch (c.genre) {
            @case ('BOOLEEN') {
              <mat-slide-toggle [formControlName]="c.nom">{{ lib(c.nom) }}</mat-slide-toggle>
            }
            @case ('ENUMERATION') {
              <mat-form-field>
                <mat-label>{{ lib(c.nom) }}</mat-label>
                  <mat-select [formControlName]="c.nom">
                      @if (c.optionnel) { <mat-option value="">—</mat-option> }
                      @for (v of c.valeurs; track v) { <mat-option [value]="v">{{ lib(v) }}</mat-option> }
                  </mat-select>
                @if (champ(c.nom).hasError('required')) { <mat-error>Champ obligatoire.</mat-error> }
              </mat-form-field>
            }
            @case ('REFERENCE') {
               <mat-form-field>
                   <mat-label>{{ lib(c.nom) }}</mat-label>
                   <mat-select [formControlName]="c.nom">
                          @for (o of options()[c.nom] ?? []; track o.id) { <mat-option [value]="o.valeurs['code']">{{ o.valeurs['libelle'] }}</mat-option> }
                   </mat-select>
                   @if (data.item && c.immuable) { <mat-hint>Code attribué automatiquement : non modifiable.</mat-hint> }
                   @if (champ(c.nom).hasError('required')) { <mat-error>Champ obligatoire.</mat-error> }
               </mat-form-field>
            }
            @default {
              <mat-form-field [class.large]="c.nom === 'localites'">
                <mat-label>{{ lib(c.nom) }}</mat-label>
                <input matInput [formControlName]="c.nom" [attr.inputmode]="c.genre === 'DECIMAL' ? 'decimal' : null" autocomplete="off" />
                @if (data.item && c.immuable) { <mat-hint>Identifiant stable : non modifiable.</mat-hint> }
                @else if (c.nom === 'localites') { <mat-hint>Facultatif · séparez les noms par « ; » (ex. Wognomé;Avénou)</mat-hint> }
                @else if (c.optionnel) { <mat-hint>Facultatif</mat-hint> }
                @if (champ(c.nom).hasError('required')) { <mat-error>Champ obligatoire.</mat-error> }
                @else if (champ(c.nom).hasError('pattern')) { <mat-error>Nombre attendu (ex. 1500 ou 0,85).</mat-error> }
              </mat-form-field>
            }
          }
        }
        <mat-form-field class="large">
          <mat-label>Motif de la {{ data.item ? 'modification' : 'création' }} (facultatif)</mat-label>
          <textarea matInput rows="2" [formControl]="motif"></textarea>
          <mat-hint align="end">{{ motif.value.length }}/500</mat-hint>
        </mat-form-field>
      </form>
      <app-erreur-panneau [erreur]="erreur()" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="envoi()">Annuler</button>
      <button mat-flat-button type="submit" form="form-parametre" [disabled]="envoi()">
        @if (envoi()) { <mat-spinner diameter="18" /> } @else { Enregistrer }
      </button>
    </mat-dialog-actions>`,
    styles: `
    .formulaire { display:grid; grid-template-columns:1fr 1fr; gap:16px; padding-top:8px; min-width:min(640px, 80vw); }
    .large, mat-slide-toggle { grid-column:1 / -1; }
    @media (max-width: 700px) { .formulaire { grid-template-columns:1fr; min-width:0; } }`,
})
export class ParametreFormDialog {
    protected readonly data = inject<ParametreFormData>(MAT_DIALOG_DATA);
    /** Champs à saisir d'abord, interrupteurs ensuite (l'ordre relatif est conservé). */
    protected readonly champs = [...this.data.definition.champs]
        .filter(c => !(this.data.item == null && c.immuable && c.optionnel))
        .sort((a, b) => Number(a.genre === 'BOOLEEN') - Number(b.genre === 'BOOLEEN'));
    private readonly ref = inject(MatDialogRef<ParametreFormDialog, ParametreResponse>);
    private readonly api = inject(ParametrageService);

    protected readonly form = new FormRecord<FormControl<string | boolean>>({});
    protected readonly motif = new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] });
    protected readonly envoi = signal(false);
    protected readonly erreur = signal<ErreurApi | null>(null);
    protected readonly titre = libelle(this.data.definition.type);
    protected readonly lib = libelle;
    protected readonly options = signal<Record<string, ParametreResponse[]>>({});

    constructor() {
        const { definition, item, prefill } = this.data;
        for (const c of definition.champs) {
            const initiale = item ? item.valeurs[c.nom] : prefill?.[c.nom];
            const ctrl: FormControl<string | boolean> = c.genre === 'BOOLEEN'
                ? new FormControl<string | boolean>(item ? initiale === true : c.activation, { nonNullable: true })
                : new FormControl<string | boolean>(initiale == null ? '' : String(initiale),
                    { nonNullable: true, validators: this.validateurs(c) });
            if (item && c.immuable) ctrl.disable();
            this.form.addControl(c.nom, ctrl);
        }
        for (const c of definition.champs) {
            if (c.genre === 'REFERENCE' && c.typeReference) {
                this.api.lister(c.typeReference, true).subscribe({
                    next: l => this.options.update(o => ({ ...o, [c.nom]: l })),
                    error: e => this.erreur.set(enErreurApi(e)),
                });
            }
        }
    }

    protected champ(nom: string): AbstractControl { return this.form.controls[nom]; }

    private validateurs(c: ChampDescription): ValidatorFn[] {
        const v: ValidatorFn[] = [];
        if (!c.optionnel) v.push(Validators.required, Validators.pattern(/\S/));
        if (c.genre === 'DECIMAL') v.push(Validators.pattern(NOMBRE));
        // Limite de la colonne « localites » côté base (500) : évite une erreur d'enregistrement peu lisible.
        if (c.nom === 'localites') v.push(Validators.maxLength(500));
        return v;
    }

    protected envoyer(): void {
        if (this.form.invalid || this.motif.invalid) { this.form.markAllAsTouched(); return; }
        const { definition, item } = this.data;
        const valeurs: Record<string, string> = {};
        for (const c of definition.champs) {
            if (item && c.immuable) continue;
            const brut = this.form.controls[c.nom].value;
            const texte = typeof brut === 'boolean' ? String(brut) : brut.trim();
            if (item ? this.inchange(c, texte, item.valeurs[c.nom]) : texte === '') continue;
            valeurs[c.nom] = texte;
        }
        if (item && Object.keys(valeurs).length === 0) { this.ref.close(); return; }

        this.envoi.set(true);
        this.erreur.set(null);
        const motif = this.motif.value.trim() || null;
        const appel = item
            ? this.api.modifier(definition.type, item.id, { version: item.version, valeurs, motif })
            : this.api.creer(definition.type, { valeurs, motif });
        appel.subscribe({
            next: r => this.ref.close(r),
            error: e => { this.erreur.set(enErreurApi(e)); this.envoi.set(false); },
        });
    }

    private inchange(c: ChampDescription, nouveau: string, ancien: unknown): boolean {
        if (c.genre === 'DECIMAL' && nouveau !== '' && typeof ancien === 'number') {
            return Number(nouveau.replace(',', '.')) === ancien;
        }
        if (c.genre === 'BOOLEEN') return nouveau === String(ancien === true);
        return nouveau === (ancien == null ? '' : String(ancien));
    }
}