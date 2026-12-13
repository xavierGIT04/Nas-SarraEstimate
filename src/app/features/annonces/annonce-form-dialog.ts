import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { versIso } from '../../core/format';
import { AnnonceMarcheResponse, CreationAnnonceMarcheRequest, NatureBien, ParametreResponse, PeriodiciteLoyer, TypeAnnonce } from '../../core/models';
import { AnnonceService } from '../../core/services';
import { ErreurPanneau } from '../../shared/ui';
import { MontantInput } from '../../core/montant-input';

export interface AnnonceFormData { annonce: AnnonceMarcheResponse | null; quartiers: ParametreResponse[]; typesBien: ParametreResponse[] }
const positif = (c: AbstractControl): ValidationErrors | null => (c.value == null || c.value === '' || Number(c.value) > 0 ? null : { positif: true });

@Component({
    selector: 'app-annonce-form-dialog',
    imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatInputModule, MatFormFieldModule, MatSelectModule, MatDatepickerModule, MatProgressSpinnerModule, ErreurPanneau, MontantInput],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <h2 mat-dialog-title>{{ edition ? 'Corriger la saisie' : 'Nouvelle annonce' }}</h2>
    <mat-dialog-content>
      <p class="discret">Ne saisissez que des faits (prix, surface, quartier) : ni texte copié, ni photo, ni numéro de téléphone.</p>
      <form [formGroup]="form" class="f" id="form-annonce" (ngSubmit)="envoyer()">
        <mat-form-field><mat-label>Source (site, provenance)</mat-label><input matInput formControlName="source" maxlength="200" />
          @if (form.controls.source.invalid && form.controls.source.touched) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
        <mat-form-field><mat-label>Lien (facultatif)</mat-label><input matInput formControlName="urlSource" maxlength="600" /></mat-form-field>
        <mat-form-field class="large"><mat-label>Titre (facultatif)</mat-label><input matInput formControlName="titre" maxlength="255" /></mat-form-field>
        <mat-form-field><mat-label>Type d’annonce</mat-label><mat-select formControlName="typeAnnonce">
          <mat-option value="VENTE">Vente</mat-option><mat-option value="LOCATION">Location</mat-option></mat-select></mat-form-field>
        <mat-form-field><mat-label>Nature</mat-label><mat-select formControlName="nature">
          <mat-option value="TERRAIN">Terrain nu</mat-option><mat-option value="BATI">Bâti</mat-option></mat-select>
          @if (type() === 'LOCATION') { <mat-hint>Seules les locations de bâti sont prises en compte.</mat-hint> }</mat-form-field>
        <mat-form-field><mat-label>Quartier</mat-label><mat-select formControlName="quartierId">
          @for (q of data.quartiers; track q.id) { <mat-option [value]="q.id">{{ q.valeurs['libelle'] }} ({{ q.valeurs['ville'] }})</mat-option> }</mat-select>
          @if (form.controls.quartierId.invalid && form.controls.quartierId.touched) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
        <mat-form-field><mat-label>Type de bien (facultatif)</mat-label><mat-select formControlName="typeBienId">
          <mat-option [value]="null">—</mat-option>
          @for (t of data.typesBien; track t.id) { <mat-option [value]="t.id">{{ t.valeurs['libelle'] }}</mat-option> }</mat-select></mat-form-field>
        <mat-form-field><mat-label>{{ type() === 'VENTE' ? 'Prix demandé (XOF)' : 'Loyer demandé (XOF)' }}</mat-label>
          <input matInput type="text" inputmode="decimal" montant formControlName="montant" />
          @if (form.controls.montant.invalid && form.controls.montant.touched) { <mat-error>Indiquez un montant strictement positif.</mat-error> }</mat-form-field>
        @if (type() === 'VENTE') {
          <mat-form-field><mat-label>Superficie de la parcelle(m²)</mat-label><input matInput type="text" inputmode="decimal" montant formControlName="surfaceTerrainM2" />
            <mat-hint>…ou le nombre de lots ci-contre.</mat-hint></mat-form-field>
          <mat-form-field><mat-label>Nombre de lots</mat-label><input matInput type="number" inputmode="decimal" formControlName="nombreLots" />
            @if (form.hasError('surfaceOuLots')) { <mat-error>Surface OU lots, jamais les deux.</mat-error> }</mat-form-field>
        }
        <mat-form-field><mat-label>Surface habitable (bâtie) (m², facultatif)</mat-label><input matInput type="text" inputmode="decimal" montant formControlName="surfaceBatieM2" /></mat-form-field>
        @if (type() === 'LOCATION') {
          <mat-form-field><mat-label>Périodicité</mat-label><mat-select formControlName="periodicite">
            <mat-option value="MENSUEL">Mensuel (longue durée)</mat-option><mat-option value="NUITEE">À la nuitée</mat-option></mat-select></mat-form-field>
          <mat-form-field><mat-label>Meublé</mat-label><mat-select formControlName="meuble">
            <mat-option [value]="null">Non précisé</mat-option><mat-option [value]="true">Oui</mat-option><mat-option [value]="false">Non</mat-option></mat-select></mat-form-field>
        }
        @if (!edition) {
          <mat-form-field><mat-label>Date de publication (facultatif)</mat-label>
            <input matInput [matDatepicker]="dp" [max]="aujourdhui" formControlName="datePublication" />
            <mat-datepicker-toggle matIconSuffix [for]="dp" /><mat-datepicker #dp /></mat-form-field>
        }
      </form>
      <app-erreur-panneau [erreur]="erreur()" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="envoi()">Annuler</button>
      <button mat-flat-button type="submit" form="form-annonce" [disabled]="envoi()">@if (envoi()) { <mat-spinner diameter="18" /> } @else { Enregistrer }</button>
    </mat-dialog-actions>`,
    styles: `.f { display:grid; grid-template-columns:1fr 1fr; gap:16px; padding-top:8px; min-width:min(680px, 80vw); } .large { grid-column:1 / -1; }
    @media (max-width: 700px) { .f { grid-template-columns:1fr; min-width:0; } }`,
})
export class AnnonceFormDialog {
    protected readonly data = inject<AnnonceFormData>(MAT_DIALOG_DATA);
    private readonly ref = inject(MatDialogRef<AnnonceFormDialog, AnnonceMarcheResponse>);
    private readonly api = inject(AnnonceService);
    private readonly fb = inject(FormBuilder);
    protected readonly edition = this.data.annonce != null;
    protected readonly aujourdhui = new Date();
    protected readonly envoi = signal(false);
    protected readonly erreur = signal<ErreurApi | null>(null);

    private readonly a = this.data.annonce;
    protected readonly form = this.fb.group({
        source: this.fb.control(this.a?.source ?? '', { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/)] }),
        urlSource: this.fb.control(this.a?.urlSource ?? '', { nonNullable: true }),
        titre: this.fb.control(this.a?.titre ?? '', { nonNullable: true }),
        typeAnnonce: this.fb.control<TypeAnnonce>(this.a?.typeAnnonce ?? 'VENTE', { nonNullable: true }),
        nature: this.fb.control<NatureBien>(this.a?.nature ?? 'TERRAIN', { nonNullable: true }),
        quartierId: this.fb.control<number | null>(this.a?.quartierId ?? null, Validators.required),
        typeBienId: this.fb.control<number | null>(null),
        montant: this.fb.control<number | null>(this.a?.montant ?? null, [Validators.required, positif]),
        surfaceTerrainM2: this.fb.control<number | null>(this.a?.surfaceTerrainM2 ?? null, [positif]),
        nombreLots: this.fb.control<number | null>(null, [positif]),
        surfaceBatieM2: this.fb.control<number | null>(this.a?.surfaceBatieM2 ?? null, [positif]),
        periodicite: this.fb.control<PeriodiciteLoyer>(this.a?.periodicite ?? 'MENSUEL', { nonNullable: true }),
        meuble: this.fb.control<boolean | null>(this.a?.meuble ?? null),
        datePublication: this.fb.control<Date | null>(null),
    }, { validators: [g => (g.get('surfaceTerrainM2')?.value && g.get('nombreLots')?.value ? { surfaceOuLots: true } : null)] });

    protected readonly type = toSignal(this.form.controls.typeAnnonce.valueChanges, { initialValue: this.form.controls.typeAnnonce.value });

    constructor() {
        if (this.edition) {
            for (const c of ['source', 'urlSource', 'titre', 'typeAnnonce', 'nature', 'quartierId', 'typeBienId'] as const) this.form.controls[c].disable();
        }
        effect(() => { if (this.type() === 'LOCATION' && !this.edition) this.form.controls.nature.setValue('BATI'); });
    }

    protected envoyer(): void {
        this.form.markAllAsTouched();
        if (this.form.invalid) return;
        const v = this.form.getRawValue();
        const location = v.typeAnnonce === 'LOCATION';
        this.envoi.set(true);
        this.erreur.set(null);
        const appel = this.a
            ? this.api.modifier(this.a.id, {
                version: this.a.version, montant: v.montant, surfaceTerrainM2: location ? null : v.surfaceTerrainM2, surfaceBatieM2: v.surfaceBatieM2,
                periodicite: location ? v.periodicite : null, meuble: location ? v.meuble : null })
            : this.api.creer({
                source: v.source.trim(), urlSource: v.urlSource.trim() || null, titre: v.titre.trim() || null,
                typeAnnonce: v.typeAnnonce, nature: location ? 'BATI' : v.nature, typeBienId: v.typeBienId, quartierId: v.quartierId!,
                surfaceTerrainM2: location ? null : v.surfaceTerrainM2, nombreLots: location ? null : v.nombreLots, surfaceBatieM2: v.surfaceBatieM2,
                montant: v.montant!, periodicite: location ? v.periodicite : null, meuble: location ? v.meuble : null,
                datePublication: v.datePublication ? versIso(v.datePublication) : null,
            } satisfies CreationAnnonceMarcheRequest);
        appel.subscribe({ next: r => this.ref.close(r), error: e => { this.erreur.set(enErreurApi(e)); this.envoi.set(false); } });
    }
}