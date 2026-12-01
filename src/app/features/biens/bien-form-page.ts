import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, forkJoin, map, of, startWith, switchMap, combineLatest } from 'rxjs';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { CreationBienRequest, NatureBien, ParametreResponse, QuartierResume } from '../../core/models';
import { BienService, ParametrageService } from '../../core/services';
import { Chargement, ErreurPanneau } from '../../shared/ui';
import { QuartierRapideDialog } from './quartier-rapide-dialog';

interface Referentiels {
  voies: ParametreResponse[]; topographies: ParametreResponse[]; statuts: ParametreResponse[];
  viabilisations: ParametreResponse[]; typesBien: ParametreResponse[]; standings: ParametreResponse[];
  typesEquipement: ParametreResponse[];
  villes: ParametreResponse[];
}

const positif = (c: AbstractControl): ValidationErrors | null => (c.value == null || c.value === '' || Number(c.value) > 0 ? null : { positif: true });
const quartierChoisi = (c: AbstractControl): ValidationErrors | null => (c.value && typeof c.value === 'object' ? null : { quartier: true });

@Component({
  selector: 'app-bien-form-page',
  imports: [ReactiveFormsModule, RouterLink, MatAutocompleteModule, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatIconModule,
    MatInputModule, MatProgressSpinnerModule, MatSelectModule, MatSlideToggleModule, Chargement, ErreurPanneau],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-entete"><div><h1>Nouveau bien</h1><p>Saisissez les caractéristiques du bien ; l’estimation se lance ensuite en un clic.</p></div></div>

    @if (erreurChargement()) { <app-erreur-panneau [erreur]="erreurChargement()" /> }
    @else if (!ref()) { <div class="carte"><app-chargement [nombre]="8" /></div> }
    @else {
      <form [formGroup]="form" (ngSubmit)="soumettre(false)" novalidate>
        <section class="carte">
          <h2>Nature du bien</h2>
          <mat-button-toggle-group formControlName="nature" aria-label="Nature du bien" hideSingleSelectionIndicator>
            <mat-button-toggle value="TERRAIN"><mat-icon>landscape</mat-icon> Terrain nu</mat-button-toggle>
            <mat-button-toggle value="BATI"><mat-icon>home</mat-icon> Bien bâti</mat-button-toggle>
          </mat-button-toggle-group>
        </section>

        <section class="carte">
          <h2>Localisation</h2>
          <div class="grille">
            <mat-form-field>
                  <mat-label>Ville</mat-label>
                  <mat-select formControlName="ville">
                      @for (r of ref()!.villes; track r.id) { <mat-option [value]="r.id">{{ r.valeurs['libelle'] }}</mat-option> }
                  </mat-select>
                  @if (form.controls.ville.invalid && form.controls.ville.touched) { <mat-error>Champ obligatoire.</mat-error> }
            </mat-form-field>
            <mat-form-field>
              <mat-label>Quartier</mat-label>
              <input matInput formControlName="quartier" [matAutocomplete]="auto" autocomplete="off" />
              <mat-autocomplete #auto="matAutocomplete" [displayWith]="afficherQuartier" (optionSelected)="quartierSelectionne($event)">
                @for (q of suggestions(); track q.id) {
                  <mat-option [value]="q">{{ q.libelle }} @if (q.prixBaseProvisoire) { <span class="puce alerte">prix provisoire</span> }</mat-option>
                }
                @if (texteQuartier().length > 0 && !existeExactement()) {
                  <mat-option [value]="null" (onSelectionChange)="$event.isUserInput && creerQuartier()"><mat-icon>add</mat-icon> Créer « {{ texteQuartier() }} »</mat-option>
                }
              </mat-autocomplete>
              @if (form.controls.quartier.touched && form.controls.quartier.invalid) { <mat-error>Choisissez un quartier dans la liste, ou créez-le.</mat-error> }
            </mat-form-field>
            <mat-form-field class="double"><mat-label>Adresse (facultatif)</mat-label><input matInput formControlName="adresse" maxlength="255" /></mat-form-field>
            <mat-form-field><mat-label>Latitude</mat-label><input matInput type="number" step="any" formControlName="latitude" />
              @if (form.hasError('coordonnees')) { <mat-error>Renseignez latitude et longitude ensemble.</mat-error> }</mat-form-field>
            <mat-form-field><mat-label>Longitude</mat-label><input matInput type="number" step="any" formControlName="longitude" /></mat-form-field>
          </div>
        </section>

        <section class="carte">
          <h2>Terrain</h2>
          <div class="grille">
            <mat-form-field><mat-label>Surface du terrain (m²)</mat-label><input matInput type="number" inputmode="decimal" formControlName="surfaceTerrainM2" />
              @if (form.controls.surfaceTerrainM2.invalid && form.controls.surfaceTerrainM2.touched) { <mat-error>Indiquez une surface strictement positive.</mat-error> }</mat-form-field>
            <mat-form-field><mat-label>Type de voie d’accès</mat-label><mat-select formControlName="typeVoieId">
              @for (r of ref()!.voies; track r.id) { <mat-option [value]="r.id">{{ r.valeurs['libelle'] }}</mat-option> }</mat-select>
              @if (form.controls.typeVoieId.invalid && form.controls.typeVoieId.touched) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
            <mat-form-field><mat-label>Topographie</mat-label><mat-select formControlName="topographieId">
              @for (r of ref()!.topographies; track r.id) { <mat-option [value]="r.id">{{ r.valeurs['libelle'] }}</mat-option> }</mat-select>
              @if (form.controls.topographieId.invalid && form.controls.topographieId.touched) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
            <mat-form-field><mat-label>Statut juridique</mat-label><mat-select formControlName="statutJuridiqueId">
              @for (r of ref()!.statuts; track r.id) { <mat-option [value]="r.id">{{ r.valeurs['libelle'] }}</mat-option> }</mat-select>
              @if (form.controls.statutJuridiqueId.invalid && form.controls.statutJuridiqueId.touched) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
            <mat-form-field class="double"><mat-label>Viabilisation (raccordements)</mat-label><mat-select formControlName="viabilisationIds" multiple>
              @for (r of ref()!.viabilisations; track r.id) { <mat-option [value]="r.id">{{ r.valeurs['libelle'] }}</mat-option> }</mat-select>
              <mat-hint>Plusieurs choix possibles ; aucun si le terrain n’est pas viabilisé.</mat-hint></mat-form-field>
          </div>
        </section>

        @if (nature() === 'BATI') {
          <section class="carte">
            <h2>Construction</h2>
            <div class="grille">
              <mat-form-field><mat-label>Type de bien</mat-label><mat-select formControlName="typeBienId">
                @for (r of ref()!.typesBien; track r.id) { <mat-option [value]="r.id">{{ r.valeurs['libelle'] }}</mat-option> }</mat-select>
                @if (form.controls.typeBienId.invalid && form.controls.typeBienId.touched) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
              <mat-form-field><mat-label>Standing</mat-label><mat-select formControlName="standingId">
                @for (r of ref()!.standings; track r.id) { <mat-option [value]="r.id">{{ r.valeurs['libelle'] }}</mat-option> }</mat-select>
                @if (form.controls.standingId.invalid && form.controls.standingId.touched) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
              <mat-form-field><mat-label>Surface bâtie (m²)</mat-label><input matInput type="number" inputmode="decimal" formControlName="surfaceBatieM2" />
                @if (form.controls.surfaceBatieM2.invalid && form.controls.surfaceBatieM2.touched) { <mat-error>Indiquez une surface strictement positive.</mat-error> }</mat-form-field>
              <mat-form-field><mat-label>Année de construction</mat-label><input matInput type="number" inputmode="numeric" formControlName="anneeConstruction" />
                @if (form.controls.anneeConstruction.invalid && form.controls.anneeConstruction.touched) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
              <mat-form-field><mat-label>Nombre de niveaux (facultatif)</mat-label><input matInput type="number" inputmode="numeric" formControlName="nombreNiveaux" /></mat-form-field>
            </div>
            <div class="locatif">
              <mat-slide-toggle formControlName="locatifOuCommercial">Bien locatif ou commercial</mat-slide-toggle>
              @if (form.controls.locatifOuCommercial.value) {
                <mat-form-field><mat-label>Loyer mensuel actuel (XOF, facultatif)</mat-label><input matInput type="number" inputmode="decimal" formControlName="loyerMensuelActuel" />
                  <mat-hint>Active la capitalisation du revenu locatif.</mat-hint></mat-form-field>
                <mat-form-field><mat-label>Nombre de lots locatifs</mat-label><input matInput type="number" inputmode="decimal" formControlName="nombreLotsLocatifs" />
                      <mat-hint>Indispensable pour un immeuble.</mat-hint></mat-form-field>
              }
            </div>
          </section>
        }

        <section class="carte">
          <div class="ligne"><h2>Équipements</h2><span class="espace"></span>
            <button mat-stroked-button type="button" (click)="ajouterEquipement()"><mat-icon>add</mat-icon> Ajouter</button></div>
          @if (form.controls.equipements.length === 0) { <p class="discret">Aucun équipement (forage, solaire, piscine, clôture…). Ajoutez-en si le bien en possède.</p> }
          @if (nature() === 'TERRAIN' && form.controls.equipements.length > 0) {
            <p class="discret">Sur un terrain nu, les équipements sont enregistrés mais ne sont pas valorisés par la méthode hédonique.</p>
          }
          <div formArrayName="equipements">
            @for (e of form.controls.equipements.controls; track e; let i = $index) {
              <div class="equipement" [formGroupName]="i">
                <mat-form-field><mat-label>Type d’équipement</mat-label><mat-select formControlName="typeEquipementId">
                  @for (r of ref()!.typesEquipement; track r.id) { <mat-option [value]="r.id">{{ r.valeurs['libelle'] }}</mat-option> }</mat-select>
                  @if (e.controls.typeEquipementId.invalid && e.controls.typeEquipementId.touched) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
                <mat-form-field><mat-label>Montant propre (XOF)</mat-label><input matInput type="number" inputmode="decimal" formControlName="montant" />
                  <mat-hint>Vide : montant de référence du catalogue.</mat-hint></mat-form-field>
                <mat-form-field><mat-label>Description</mat-label><input matInput formControlName="description" maxlength="255" /></mat-form-field>
                <button mat-icon-button type="button" aria-label="Retirer cet équipement" (click)="retirerEquipement(i)"><mat-icon>delete_outline</mat-icon></button>
              </div>
            }
          </div>
        </section>

        <app-erreur-panneau [erreur]="erreur()" />
        <div class="actions">
          <a mat-button routerLink="/biens">Annuler</a><span class="espace"></span>
          <button mat-stroked-button type="submit" [disabled]="envoi()">Enregistrer</button>
          <button mat-flat-button type="button" [disabled]="envoi()" (click)="soumettre(true)">
            <mat-icon>calculate</mat-icon>
            @if (envoi()) { <mat-spinner diameter="18" /> } @else { Enregistrer et estimer }
          </button>
        </div>
      </form>
    }`,
  styles: `
    .double { grid-column: span 2; } @media (max-width: 600px) { .double { grid-column: auto; } }
    .locatif { display:flex; gap:24px; align-items:center; flex-wrap:wrap; margin-top:16px; }
    .equipement { display:grid; grid-template-columns: 1.2fr 1fr 1.4fr auto; gap:12px; align-items:start; margin-top:12px; }
    @media (max-width: 800px) { .equipement { grid-template-columns: 1fr; } }
    .actions { display:flex; gap:12px; align-items:center; position:sticky; bottom:0; padding:12px 0; background:linear-gradient(transparent, var(--app-fond) 30%); }`,
})
export class BienFormPage {
  private readonly fb = inject(FormBuilder);
  private readonly biens = inject(BienService);
  private readonly parametres = inject(ParametrageService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);

  protected readonly ref = signal<Referentiels | null>(null);
  protected readonly erreurChargement = signal<ErreurApi | null>(null);
  protected readonly erreur = signal<ErreurApi | null>(null);
  protected readonly envoi = signal(false);


  protected readonly form = this.fb.group({
    nature: this.fb.control<NatureBien>('TERRAIN', { nonNullable: true }),
    quartier: this.fb.control<QuartierResume | string | null>(null, [quartierChoisi]),
    ville: this.fb.control<number | null>(null, Validators.required),
    adresse: this.fb.control('', { nonNullable: true }),
    latitude: this.fb.control<number | null>(null),
    longitude: this.fb.control<number | null>(null),
    surfaceTerrainM2: this.fb.control<number | null>(null, [Validators.required, positif]),
    typeVoieId: this.fb.control<number | null>(null, Validators.required),
    topographieId: this.fb.control<number | null>(null, Validators.required),
    statutJuridiqueId: this.fb.control<number | null>(null, Validators.required),
    viabilisationIds: this.fb.control<number[]>([], { nonNullable: true }),
    typeBienId: this.fb.control<number | null>(null),
    standingId: this.fb.control<number | null>(null),
    surfaceBatieM2: this.fb.control<number | null>(null, [positif]),
    anneeConstruction: this.fb.control<number | null>(null),
    nombreNiveaux: this.fb.control<number | null>(null),
    locatifOuCommercial: this.fb.control(false, { nonNullable: true }),
    loyerMensuelActuel: this.fb.control<number | null>(null, [positif]),
    nombreLotsLocatifs: this.fb.control<number | null>(null, [positif]) ,
    equipements: this.fb.array([this.nouvelEquipement()].slice(1)),
  }, { validators: [(g) => ((g.get('latitude')?.value == null) === (g.get('longitude')?.value == null) ? null : { coordonnees: true })] });

  protected readonly nature = toSignal(this.form.controls.nature.valueChanges, { initialValue: this.form.controls.nature.value });
  protected readonly texteQuartier = toSignal(
    this.form.controls.quartier.valueChanges.pipe(map(v => (typeof v === 'string' ? v.trim() : ''))), { initialValue: '' });
  protected readonly suggestions = toSignal(
        combineLatest([
            this.form.controls.quartier.valueChanges.pipe(
                startWith(''), map(v => (typeof v === 'string' ? v : '')), debounceTime(200), distinctUntilChanged()),
            this.form.controls.ville.valueChanges.pipe(startWith(this.form.controls.ville.value), distinctUntilChanged()),
        ]).pipe(
            switchMap(([t, villeId]) => villeId == null
                ? of([] as QuartierResume[])
                : this.biens.rechercherQuartiers(t, villeId).pipe(catchError(() => of([] as QuartierResume[]))))),
        { initialValue: [] as QuartierResume[] });

  constructor() {
    // Champs obligatoires du bâti : activés seulement pour la nature BATI.
    effect(() => {
      const bati = this.nature() === 'BATI';
      for (const c of [this.form.controls.typeBienId, this.form.controls.standingId, this.form.controls.surfaceBatieM2, this.form.controls.anneeConstruction]) {
        if (bati) c.addValidators(Validators.required); else c.removeValidators(Validators.required);
        c.updateValueAndValidity({ emitEvent: false });
      }
    });
    forkJoin({
      voies: this.parametres.lister('types-voie', true), topographies: this.parametres.lister('topographies', true),
      statuts: this.parametres.lister('statuts-juridiques', true), viabilisations: this.parametres.lister('viabilisations', true),
      typesBien: this.parametres.lister('types-bien', true), standings: this.parametres.lister('standings', true),
      typesEquipement: this.parametres.lister('types-equipement', true),
      villes: this.parametres.lister('villes', true),
    }).subscribe({
        next: r => {
            this.ref.set(r);
            if (this.form.controls.ville.value == null && r.villes.length > 0) this.form.controls.ville.setValue(r.villes[0].id);
        },
        error: e => this.erreurChargement.set(enErreurApi(e)),
    });
      // Changer de ville invalide le quartier choisi.
      this.form.controls.ville.valueChanges.pipe(takeUntilDestroyed())
          .subscribe(() => this.form.controls.quartier.setValue(null));
  }

  private nouvelEquipement() {
    return this.fb.group({
      typeEquipementId: this.fb.control<number | null>(null, Validators.required),
      montant: this.fb.control<number | null>(null, [positif]),
      description: this.fb.control('', { nonNullable: true }),
    });
  }
  protected ajouterEquipement(): void { (this.form.controls.equipements as FormArray).push(this.nouvelEquipement()); }
  protected retirerEquipement(i: number): void { this.form.controls.equipements.removeAt(i); }

  protected afficherQuartier = (q: QuartierResume | string | null): string => (q && typeof q === 'object' ? q.libelle : (q ?? ''));
  protected existeExactement(): boolean {
    const t = this.texteQuartier().toLowerCase();
    return this.suggestions().some(q => q.libelle.toLowerCase() === t);
  }
  protected quartierSelectionne(e: MatAutocompleteSelectedEvent): void {
    if (e.option.value === null) this.form.controls.quartier.setValue(this.texteQuartier());
  }
    protected creerQuartier(): void {
        const libelle = this.texteQuartier();
        const villeId = this.form.controls.ville.value;
        if (villeId == null) { this.form.controls.ville.markAsTouched(); return; }
        const ville = String(this.ref()?.villes.find(v => v.id === villeId)?.valeurs['libelle'] ?? '');
        this.dialog.open(QuartierRapideDialog, { data: { libelle, villeId, ville } }).afterClosed().subscribe((r: ParametreResponse | undefined) => {
            if (!r) { this.form.controls.quartier.setValue(libelle); return; }
            this.form.controls.quartier.setValue({
                id: r.id, code: String(r.valeurs['code']), libelle: String(r.valeurs['libelle']),
                prixBaseTerrainM2: Number(r.valeurs['prixBaseTerrainM2']), prixBaseProvisoire: r.valeurs['prixBaseProvisoire'] === true,
                villeId, ville,
            });
        });
    }

  protected soumettre(estimer: boolean): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) { this.erreur.set(new ErreurApi(400, 'Le formulaire contient des champs à corriger.', 'Les champs en rouge sont obligatoires ou invalides.')); return; }
    const v = this.form.getRawValue();
    const bati = v.nature === 'BATI';
    const req: CreationBienRequest = {
      nature: v.nature, quartierId: (v.quartier as QuartierResume).id,
      adresse: v.adresse.trim() || null, latitude: v.latitude, longitude: v.longitude,
      surfaceTerrainM2: v.surfaceTerrainM2!, typeVoieId: v.typeVoieId!, topographieId: v.topographieId!, statutJuridiqueId: v.statutJuridiqueId!,
      viabilisationIds: v.viabilisationIds,
      equipements: v.equipements.map(e => ({ typeEquipementId: e.typeEquipementId!, montant: e.montant, description: e.description.trim() || null })),
      ...(bati ? {
        typeBienId: v.typeBienId, standingId: v.standingId, surfaceBatieM2: v.surfaceBatieM2, anneeConstruction: v.anneeConstruction,
        nombreNiveaux: v.nombreNiveaux, locatifOuCommercial: v.locatifOuCommercial,
        loyerMensuelActuel: v.locatifOuCommercial ? v.loyerMensuelActuel : null,
        nombreLotsLocatifs: v.locatifOuCommercial ? v.nombreLotsLocatifs : null
      } : {}),
    };
    this.envoi.set(true);
    this.erreur.set(null);
    this.biens.creer(req).subscribe({
      next: b => this.router.navigate(['/biens', b.id], { queryParams: estimer ? { estimer: 1 } : {} }),
      error: e => { this.erreur.set(enErreurApi(e)); this.envoi.set(false); },
    });
  }
}
