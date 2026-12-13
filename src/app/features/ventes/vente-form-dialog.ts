import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import {MatInput, MatInputModule} from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { aujourdhuiIso, libelle } from '../../core/format';
import { MontantInput } from '../../core/montant-input';
import { NatureBien, NiveauVerification, ParametreResponse, TypePrixVente, TypeSourceVente, VenteMarcheResponse } from '../../core/models';
import { VenteMarcheService } from '../../core/services';
import { ErreurPanneau } from '../../shared/ui';
import {MatDatepicker, MatDatepickerInput, MatDatepickerToggle} from "@angular/material/datepicker";

export interface VenteFormData {
    vente: VenteMarcheResponse | null;
    quartiers: ParametreResponse[];
    voies: ParametreResponse[];
    topographies: ParametreResponse[];
    statuts: ParametreResponse[];
}
const positif = (c: AbstractControl): ValidationErrors | null => (c.value == null || c.value === '' || Number(c.value) > 0 ? null : { positif: true });

const SOURCES: TypeSourceVente[] = ['ACTE_NOTARIE', 'NOTAIRE_PARTENAIRE', 'AGENT_TERRAIN', 'PARTENAIRE_AGENCE', 'AUTRE'];
const VERIFICATIONS: NiveauVerification[] = ['NON_VERIFIEE', 'RECOUPEE', 'DOCUMENTEE'];

@Component({
    selector: 'app-vente-form-dialog',
    imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatSelectModule, MatProgressSpinnerModule, ErreurPanneau, MontantInput, MatInput, MatDatepicker, MatDatepickerToggle, MatDatepickerInput],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <h2 mat-dialog-title>{{ edition ? 'Corriger la vente' : 'Nouvelle vente du marché' }}</h2>
    <mat-dialog-content>
      <p class="discret">Ne saisissez que des faits : ni nom d’acheteur ou de vendeur, ni téléphone, ni adresse précise. Une vente « non vérifiée » est enregistrée mais ignorée des calculs.</p>
      <form [formGroup]="form" class="f" id="form-vente" (ngSubmit)="envoyer()">
        <mat-form-field><mat-label>Quartier</mat-label><mat-select formControlName="quartierId">
          @for (q of data.quartiers; track q.id) { <mat-option [value]="q.id">{{ q.valeurs['libelle'] }} ({{ q.valeurs['ville'] }})</mat-option> }</mat-select>
          @if (form.controls.quartierId.invalid && form.controls.quartierId.touched) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
        <mat-form-field><mat-label>Nature</mat-label><mat-select formControlName="nature">
          <mat-option value="TERRAIN">Terrain nu</mat-option><mat-option value="BATI">Bâti</mat-option></mat-select></mat-form-field>
        <mat-form-field><mat-label>Superficie de la parcelle (m²)</mat-label>
          <input matInput type="text" inputmode="decimal" montant formControlName="surfaceTerrainM2" />
          @if (form.controls.surfaceTerrainM2.invalid && form.controls.surfaceTerrainM2.touched) { <mat-error>Indiquez une surface strictement positive.</mat-error> }</mat-form-field>
        <mat-form-field><mat-label>Surface habitable (bâtie) (m², facultatif)</mat-label>
          <input matInput type="text" inputmode="decimal" montant formControlName="surfaceBatieM2" /></mat-form-field>
        <mat-form-field><mat-label>Prix de vente (XOF)</mat-label>
          <input matInput type="text" inputmode="decimal" montant formControlName="prix" />
          @if (form.controls.prix.invalid && form.controls.prix.touched) { <mat-error>Indiquez un prix strictement positif.</mat-error> }</mat-form-field>
        <mat-form-field><mat-label>Type de prix</mat-label><mat-select formControlName="typePrix">
          <mat-option value="DECLARE">{{ lib('DECLARE') }}</mat-option><mat-option value="CONSTATE">{{ lib('CONSTATE') }}</mat-option></mat-select>
          <mat-hint>Déclaré : prix de l’acte, parfois sous-évalué.</mat-hint></mat-form-field>
        <mat-form-field><mat-label>Date de la vente</mat-label>
          <input matInput [matDatepicker]="dp" [max]="aujourdhui" formControlName="dateVente" />
            <mat-datepicker-toggle matIconSuffix [for]="dp" /><mat-datepicker #dp />
          @if (form.controls.dateVente.invalid && form.controls.dateVente.touched) { <mat-error>Indiquez une date (pas dans le futur).</mat-error> }</mat-form-field>
        <mat-form-field><mat-label>Type de source</mat-label><mat-select formControlName="typeSource">
          @for (s of sources; track s) { <mat-option [value]="s">{{ lib(s) }}</mat-option> }</mat-select></mat-form-field>
        <mat-form-field><mat-label>Libellé de la source (facultatif)</mat-label>
          <input matInput formControlName="libelleSource" maxlength="120" />
          <mat-hint>Ex. nom d’une étude.</mat-hint></mat-form-field>
        <mat-form-field><mat-label>Niveau de vérification</mat-label><mat-select formControlName="verification">
          @for (n of verifications; track n) { <mat-option [value]="n">{{ lib(n) }}</mat-option> }</mat-select></mat-form-field>

        <mat-form-field><mat-label>Type de voie (terrain nu)</mat-label><mat-select formControlName="typeVoieId">
              <mat-option [value]="null">—</mat-option>
              @for (r of data.voies; track r.id) { <mat-option [value]="r.id">{{ r.valeurs['libelle'] }}</mat-option> }</mat-select></mat-form-field>
        <mat-form-field><mat-label>Topographie (terrain nu)</mat-label><mat-select formControlName="topographieId">
              <mat-option [value]="null">—</mat-option>
              @for (r of data.topographies; track r.id) { <mat-option [value]="r.id">{{ r.valeurs['libelle'] }}</mat-option> }</mat-select></mat-form-field>
        <mat-form-field class="large"><mat-label>Statut juridique (terrain nu)</mat-label><mat-select formControlName="statutJuridiqueId">
              <mat-option [value]="null">—</mat-option>
              @for (r of data.statuts; track r.id) { <mat-option [value]="r.id">{{ r.valeurs['libelle'] }}</mat-option> }</mat-select>
              <mat-hint>Les trois sont nécessaires pour que la vente serve à corriger le coefficient de zone (apprentissage). Sinon elle ne sert qu'aux estimations.</mat-hint></mat-form-field>
          
        <mat-form-field class="large"><mat-label>Commentaire (facultatif)</mat-label>
          <input matInput formControlName="commentaire" maxlength="255" /></mat-form-field>
        @if (edition) {
          <mat-form-field class="large"><mat-label>Motif de la correction (obligatoire)</mat-label>
            <input matInput formControlName="motif" maxlength="500" />
            <mat-hint>Conservé dans le journal avec les anciennes et nouvelles valeurs.</mat-hint></mat-form-field>
        }
      </form>
      <app-erreur-panneau [erreur]="erreur()" />
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close [disabled]="envoi()">Annuler</button>
      <button mat-flat-button type="submit" form="form-vente" [disabled]="envoi()">@if (envoi()) { <mat-spinner diameter="18" /> } @else { Enregistrer }</button>
    </mat-dialog-actions>`,
    styles: `.f { display:grid; grid-template-columns:1fr 1fr; gap:16px; padding-top:8px; min-width:min(680px, 80vw); } .large { grid-column:1 / -1; }
      @media (max-width: 700px) { .f { grid-template-columns:1fr; min-width:0; } }`,
})
export class VenteFormDialog {
    protected readonly data = inject<VenteFormData>(MAT_DIALOG_DATA);
    private readonly ref = inject(MatDialogRef<VenteFormDialog, VenteMarcheResponse>);
    private readonly api = inject(VenteMarcheService);
    private readonly fb = inject(FormBuilder);
    protected readonly edition = this.data.vente != null;
    protected readonly aujourdhui = aujourdhuiIso();
    protected readonly lib = libelle;
    protected readonly sources = SOURCES;
    protected readonly verifications = VERIFICATIONS;
    protected readonly envoi = signal(false);
    protected readonly erreur = signal<ErreurApi | null>(null);

    private readonly v = this.data.vente;
    protected readonly form = this.fb.group({
        quartierId: this.fb.control<number | null>(this.v?.quartierId ?? null, Validators.required),
        nature: this.fb.control<NatureBien>(this.v?.nature ?? 'TERRAIN', { nonNullable: true }),
        surfaceTerrainM2: this.fb.control<number | null>(this.v?.surfaceTerrainM2 ?? null, [Validators.required, positif]),
        surfaceBatieM2: this.fb.control<number | null>(this.v?.surfaceBatieM2 ?? null, [positif]),
        prix: this.fb.control<number | null>(this.v?.prix ?? null, [Validators.required, positif]),
        typePrix: this.fb.control<TypePrixVente>(this.v?.typePrix ?? 'DECLARE', { nonNullable: true }),
        dateVente: this.fb.control(this.v?.dateVente ?? '', { nonNullable: true, validators: [Validators.required] }),
        typeSource: this.fb.control<TypeSourceVente>(this.v?.typeSource ?? 'AGENT_TERRAIN', { nonNullable: true }),
        libelleSource: this.fb.control(this.v?.libelleSource ?? '', { nonNullable: true }),
        verification: this.fb.control<NiveauVerification>(this.v?.verification ?? 'NON_VERIFIEE', { nonNullable: true }),
        commentaire: this.fb.control(this.v?.commentaire ?? '', { nonNullable: true }),
        motif: this.fb.control('', { nonNullable: true }),
        typeVoieId: this.fb.control<number | null>(this.v?.typeVoie?.id ?? null),
        topographieId: this.fb.control<number | null>(this.v?.topographie?.id ?? null),
        statutJuridiqueId: this.fb.control<number | null>(this.v?.statutJuridique?.id ?? null),
    });

    constructor() {
        if (this.edition) {
            this.form.controls.quartierId.disable();
            this.form.controls.nature.disable();
        }
    }

    protected envoyer(): void {
        this.form.markAllAsTouched();
        if (this.form.invalid) return;
        const f = this.form.getRawValue();
        const appel = this.v
            ? this.envoyerCorrection(this.v, f)
            : this.api.creer({
                quartierId: f.quartierId!, nature: f.nature, surfaceTerrainM2: f.surfaceTerrainM2!, surfaceBatieM2: f.surfaceBatieM2,
                prix: f.prix!, typePrix: f.typePrix, dateVente: f.dateVente, typeSource: f.typeSource,
                libelleSource: f.libelleSource.trim() || null, verification: f.verification,
                commentaire: f.commentaire.trim() || null,
                typeVoieId: f.typeVoieId, topographieId: f.topographieId,
                statutJuridiqueId: f.statutJuridiqueId
            });
        if (!appel) return;
        this.envoi.set(true);
        this.erreur.set(null);
        appel.subscribe({ next: r => this.ref.close(r), error: e => { this.erreur.set(enErreurApi(e)); this.envoi.set(false); } });
    }

    private envoyerCorrection(v: VenteMarcheResponse, f: ReturnType<typeof this.form.getRawValue>) {
        const motif = f.motif.trim();
        if (!motif) { this.erreur.set(new ErreurApi(400, 'Indiquez le motif de la correction.')); return null; }
        return this.api.modifier(v.id, {
            version: v.version, motif, surfaceTerrainM2: f.surfaceTerrainM2, surfaceBatieM2: f.surfaceBatieM2,
            prix: f.prix, typePrix: f.typePrix, dateVente: f.dateVente, typeSource: f.typeSource,
            libelleSource: f.libelleSource.trim() || null, verification: f.verification,
            commentaire: f.commentaire.trim() || null,
            typeVoieId: f.typeVoieId, topographieId: f.topographieId,
            statutJuridiqueId: f.statutJuridiqueId
        });
    }
}