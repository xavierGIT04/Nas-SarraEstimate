import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { SEUILS_JAUGE, formaterNombre, formaterPourcentage, formaterXof, libelle } from '../../core/format';
import { lireDetail } from '../../core/json-detail';
import { DossierEstimationResponse, DossierMethode, SaisieDossierRequest, TypeAjustement } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { DossierService } from '../../core/services';
import { ConfirmationDialog } from '../../shared/confirmation-dialog';
import { Chargement, ErreurPanneau, Fourchette } from '../../shared/ui';

const positif = (c: AbstractControl): ValidationErrors | null => (c.value == null || c.value === '' || Number(c.value) > 0 ? null : { positif: true });
const pourcent = (c: AbstractControl): ValidationErrors | null => (c.value == null || c.value === '' || (Number(c.value) >= 0 && Number(c.value) <= 100) ? null : { pourcent: true });

type AjustementGroup = FormGroup<{
    type: FormControl<TypeAjustement>;
    libelle: FormControl<string>;
    commentaire: FormControl<string>;
    impactPourcent: FormControl<number | null>;
}>;

function nouvelAjustement(type: TypeAjustement = 'FORCE', libelleSaisi = '', commentaire = '', impact: number | null = null): AjustementGroup {
    return new FormGroup({
        type: new FormControl<TypeAjustement>(type, { nonNullable: true }),
        libelle: new FormControl(libelleSaisi, { nonNullable: true, validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(150)] }),
        commentaire: new FormControl(commentaire, { nonNullable: true, validators: [Validators.maxLength(500)] }),
        impactPourcent: new FormControl<number | null>(impact, [pourcent]),
    });
}

const COLONNES_VENTE = [
    { cle: 'titre', titre: 'Bien' }, { cle: 'montant', titre: 'Prix demandé' },
    { cle: 'surfaceTerrainM2', titre: 'Surface (m²)' }, { cle: 'prixM2', titre: 'Prix au m²' },
];
const COLONNES_LOYER = [
    { cle: 'titre', titre: 'Bien' }, { cle: 'periodicite', titre: 'Type de loyer' },
    { cle: 'montantAnnonce', titre: 'Loyer annoncé' }, { cle: 'loyerMensuelNormalise', titre: 'Loyer mensuel retenu' },
];
const CLES_MONTANT = new Set(['montant', 'montantAnnonce', 'loyerMensuelNormalise', 'prixM2']);

@Component({
    selector: 'app-dossier-page',
    imports: [DatePipe, RouterLink, ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule,
        MatProgressSpinnerModule, MatSelectModule, Chargement, ErreurPanneau, Fourchette],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    @if (erreurChargement()) { <app-erreur-panneau [erreur]="erreurChargement()" /> }
    @else if (!dossier()) { <div class="carte"><app-chargement [nombre]="8" /></div> }
    @else {
        @if (dossier(); as d) {
            <div class="page-entete no-print">
                <div><h1>Dossier client · estimation #{{ d.estimationId }}</h1>
                    <p>{{ d.statut === 'EMIS' ? 'Dossier émis : il n’est plus modifiable.' : 'Brouillon : complétez la saisie, vérifiez l’aperçu, puis émettez.' }}</p></div>
                <div class="ligne">
                    <a mat-button [routerLink]="['/estimations', d.estimationId]"><mat-icon>arrow_back</mat-icon> Estimation</a>
                    <button mat-stroked-button (click)="imprimer()"><mat-icon>print</mat-icon> Imprimer / PDF</button>
                </div>
            </div>

            @if (d.statut === 'BROUILLON') {
                <section class="carte no-print">
                    <h2>Saisie du dossier</h2>
                    <form [formGroup]="form" (ngSubmit)="enregistrer()" novalidate>
                        <div class="grille">
                            <mat-form-field class="double"><mat-label>Nom du client (mandant)</mat-label>
                                <input matInput formControlName="mandant" maxlength="150" placeholder="Ex. Mr Richard Gnininvi" />
                                <mat-hint>Obligatoire pour émettre. Civilité incluse ; plusieurs mandants : « Mr X et Mme Y ».</mat-hint></mat-form-field>
                            <mat-form-field><mat-label>Prix demandé par le client (XOF, facultatif)</mat-label>
                                <input matInput type="number" inputmode="decimal" formControlName="prixDemande" />
                                @if (form.controls.prixDemande.invalid) { <mat-error>Indiquez un prix strictement positif.</mat-error> }</mat-form-field>
                        </div>
                        <mat-form-field class="plein"><mat-label>Recommandation de l’agence (vendre ou louer, prix d’affichage…)</mat-label>
                            <textarea matInput rows="6" formControlName="recommandation" maxlength="4000"></textarea>
                            <mat-hint align="end">{{ form.controls.recommandation.value.length }}/4000</mat-hint></mat-form-field>

                        <div class="ligne entete-liste"><h3>Forces et faiblesses du bien</h3><span class="espace"></span>
                            <button mat-stroked-button type="button" (click)="ajouter('FORCE')"><mat-icon>add</mat-icon> Force</button>
                            <button mat-stroked-button type="button" (click)="ajouter('FAIBLESSE')"><mat-icon>add</mat-icon> Faiblesse</button></div>
                        <p class="discret">Informatif : ces éléments n’entrent dans aucun calcul de prix et aucun total n’est affiché.</p>
                        @for (g of form.controls.ajustements.controls; track g; let i = $index) {
                            <div class="ajustement" [formGroup]="g">
                                <mat-form-field><mat-label>Type</mat-label><mat-select formControlName="type">
                                    <mat-option value="FORCE">Force</mat-option><mat-option value="FAIBLESSE">Faiblesse</mat-option></mat-select></mat-form-field>
                                <mat-form-field><mat-label>Élément</mat-label><input matInput formControlName="libelle" maxlength="150" />
                                    @if (g.controls.libelle.invalid && g.controls.libelle.touched) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
                                <mat-form-field><mat-label>Commentaire</mat-label><input matInput formControlName="commentaire" maxlength="500" /></mat-form-field>
                                <mat-form-field><mat-label>Impact indicatif (%)</mat-label><input matInput type="number" inputmode="decimal" formControlName="impactPourcent" />
                                    @if (g.controls.impactPourcent.invalid) { <mat-error>Entre 0 et 100.</mat-error> }</mat-form-field>
                                <button mat-icon-button type="button" aria-label="Retirer cet élément" (click)="retirer(i)"><mat-icon>delete_outline</mat-icon></button>
                            </div>
                        }

                        <app-erreur-panneau [erreur]="erreur()" />
                        <div class="ligne actions">
                            <span class="espace"></span>
                            <button mat-stroked-button type="submit" [disabled]="envoi()">Enregistrer</button>
                            <button mat-flat-button type="button" [disabled]="envoi() || !mandantSaisi()" (click)="emettre()"
                                    [title]="mandantSaisi() ? '' : 'Renseignez le nom du client pour émettre'">
                                @if (envoi()) { <mat-spinner diameter="18" /> } @else { <ng-container><mat-icon>verified</mat-icon> Émettre le dossier</ng-container> }
                            </button>
                        </div>
                    </form>

                    @if (d.avertissementsInternes.length) {
                        <div class="internes">
                            <h3><mat-icon>visibility_off</mat-icon> À relire avant émission (non imprimé)</h3>
                            <ul>@for (a of d.avertissementsInternes; track $index) { <li>{{ a }}</li> }</ul>
                        </div>
                    }
                </section>
            }

            <!-- ================= DOCUMENT CLIENT ================= -->
            <article class="doc carte">
                <header class="doc-tete">
                    <img src="logo.png" alt="Nas-Sarra Immobilier" class="logo" />
                    <div>
                        <h1>Dossier d’estimation immobilière</h1>
                        <p>Référence <strong>{{ d.reference ?? 'attribuée à l’émission' }}</strong>
                            · Établi le {{ d.dateEtablissement | date:'dd/MM/yyyy' }} · Valable jusqu’au {{ d.dateValidite | date:'dd/MM/yyyy' }}</p>
                        @if (d.identification.mandant) { <p>Bien évalué : propriété de <strong>{{ d.identification.mandant }}</strong></p> }
                        @if (d.statut === 'BROUILLON') { <p class="brouillon">BROUILLON — ne pas remettre au client</p> }
                    </div>
                </header>

                <section class="doc-section">
                    <h2>1. Identification du bien</h2>
                    <dl class="fiche">
                        @if (d.identification.adresse) { <div><dt>Adresse</dt><dd>{{ d.identification.adresse }}</dd></div> }
                        <div><dt>Quartier / Ville</dt><dd>{{ d.identification.quartier }}@if (d.identification.ville) { · {{ d.identification.ville }} }</dd></div>
                        <div><dt>Nature</dt><dd>{{ lib(d.identification.nature) }}</dd></div>
                        @if (d.identification.typeBien) { <div><dt>Type de bien</dt><dd>{{ d.identification.typeBien }}</dd></div> }
                        @if (d.identification.standing) { <div><dt>Standing</dt><dd>{{ d.identification.standing }}</dd></div> }
                        @if (d.identification.anneeConstruction) { <div><dt>Année de construction</dt><dd>{{ d.identification.anneeConstruction }}</dd></div> }
                        @if (d.identification.nombreNiveaux) { <div><dt>Niveaux</dt><dd>{{ d.identification.nombreNiveaux }}</dd></div> }
                        <div><dt>Surface du terrain</dt><dd>{{ nombre(d.identification.surfaceTerrainM2) }} m²</dd></div>
                        @if (d.identification.surfaceBatieM2) { <div><dt>Surface bâtie</dt><dd>{{ nombre(d.identification.surfaceBatieM2) }} m²</dd></div> }
                        @if (d.identification.nombreLotsLocatifs) { <div><dt>Lots locatifs</dt><dd>{{ d.identification.nombreLotsLocatifs }}</dd></div> }
                        @if (d.identification.equipements.length) { <div><dt>Équipements</dt><dd>{{ d.identification.equipements.join(', ') }}</dd></div> }
                    </dl>
                </section>

                @if (d.contexteSecteur) {
                    <section class="doc-section"><h2>2. Le secteur</h2><p class="texte">{{ d.contexteSecteur }}</p></section>
                }

                <section class="doc-section">
                    <h2>3. Résultat en un coup d’œil</h2>
                    <div class="etiquette">Valeur d’estimation retenue</div>
                    <div class="central montant">{{ xof(d.resultat.prixCentral) }}</div>
                    <app-fourchette [min]="d.resultat.prixMin" [central]="d.resultat.prixCentral" [max]="d.resultat.prixMax" />
                    <p>Fiabilité de l’estimation : <strong>{{ mot(d.resultat.indiceConfiance) }}</strong>
                        @if (d.resultat.statutEstimation === 'PARTIELLE') { · certaines méthodes n’ont pas pu être appliquées }</p>
                </section>

                <section class="doc-section">
                    <h2>4. Comment nous avons estimé</h2>
                    @for (m of d.methodes; track m.methode) {
                        <div class="methode">
                            <h3>{{ m.titre }}</h3>
                            <p>{{ m.explication }}</p>
                            <p class="montant"><strong>{{ xof(m.prixCentral) }}</strong>
                                <span class="discret"> · fourchette {{ xof(m.prixMin) }} à {{ xof(m.prixMax) }} · poids dans la valeur retenue {{ pct(m.partFusion) }}</span></p>
                        </div>
                    }
                    @if (d.lectureEcart) { <p class="ecart">{{ d.lectureEcart }}</p> }
                </section>

                @if (aReferences()) {
                    <section class="doc-section">
                        <h2>5. Références de marché</h2>
                        @for (m of d.methodes; track m.methode) {
                            @let r = references(m);
                            @if (r) {
                                <h3>{{ m.methode === 'CAPITALISATION' ? 'Loyers comparables' : 'Annonces comparables' }}</h3>
                                <div class="table-defilante"><table class="t">
                                    <thead><tr>@for (c of r.colonnes; track c.cle) { <th>{{ c.titre }}</th> }</tr></thead>
                                    <tbody>@for (l of r.lignes; track $index) { <tr>@for (c of r.colonnes; track c.cle) { <td [class.montant]="estMontant(c.cle)">{{ cellule(c.cle, l[c.cle]) }}</td> }</tr> }</tbody>
                                </table></div>
                            }
                        }
                    </section>
                }

                @if (d.pointsAttention.length) {
                    <section class="doc-section">
                        <h2>6. Points d’attention</h2>
                        <ul>@for (p of d.pointsAttention; track $index) { <li>{{ p }}</li> }</ul>
                    </section>
                }

                <section class="doc-section">
                    <h2>7. Stratégie de prix</h2>
                    @if (d.strategie.prixDemande != null) {
                        <p>Prix demandé : <strong>{{ xof(d.strategie.prixDemande) }}</strong>
                            @if (d.strategie.ecartPrixDemande != null) { · écart avec l’estimation : {{ ecart(d.strategie.ecartPrixDemande) }} }
                            @if (d.strategie.positionnement) { · <span class="puce info">{{ lib(d.strategie.positionnement) }}</span> }</p>
                    }
                    <dl class="fiche">
                        <div><dt>Offre d’ouverture conseillée</dt><dd class="montant">{{ xof(d.strategie.prixPlancher) }}</dd></div>
                        <div><dt>Valeur d’estimation</dt><dd class="montant">{{ xof(d.strategie.prixCible) }}</dd></div>
                        <div><dt>Prix maximum acceptable</dt><dd class="montant">{{ xof(d.strategie.prixPlafond) }}</dd></div>
                        <div><dt>Prix d’affichage suggéré</dt><dd class="montant">{{ xof(d.strategie.affichageMin) }} à {{ xof(d.strategie.affichageMax) }}</dd></div>
                    </dl>
                    @if (d.forces.length || d.faiblesses.length) {
                        <div class="deux">
                            <div><h3>Forces</h3>@if (!d.forces.length) { <p class="discret">—</p> }
                                <ul>@for (a of d.forces; track $index) { <li><strong>{{ a.libelle }}</strong>@if (a.impactPourcent != null) { ({{ a.impactPourcent }} %) }@if (a.commentaire) { — {{ a.commentaire }} }</li> }</ul></div>
                            <div><h3>Faiblesses</h3>@if (!d.faiblesses.length) { <p class="discret">—</p> }
                                <ul>@for (a of d.faiblesses; track $index) { <li><strong>{{ a.libelle }}</strong>@if (a.impactPourcent != null) { ({{ a.impactPourcent }} %) }@if (a.commentaire) { — {{ a.commentaire }} }</li> }</ul></div>
                        </div>
                    }
                    @if (d.strategie.recommandation) {
                        <h3>Nos recommandations</h3><p class="texte">{{ d.strategie.recommandation }}</p>
                    }
                </section>

                <section class="doc-section">
                    <h2>8. Pièces à transmettre pour démarrer la commercialisation</h2>
                    <ul class="pieces">@for (p of d.piecesAFournir; track p) { <li>☐ {{ p }}</li> }</ul>
                </section>

                <section class="doc-section">
                    <h2>9. Conditions et signature</h2>
                    <p>{{ d.conditions }}</p>
                    <div class="signature">
                        <p>Pour Nas-Sarra Immobilier<br>Lomé, le {{ d.dateEtablissement | date:'dd/MM/yyyy' }}</p>
                        <p><strong>La Direction</strong></p>
                    </div>
                </section>
            </article>
        }
    }`,
    styles: `
    .double { grid-column: span 2; } @media (max-width: 600px) { .double { grid-column: auto; } }
    .plein { width:100%; margin-top:16px; }
    .entete-liste { margin-top:20px; } .entete-liste h3 { margin:0; }
    .ajustement { display:grid; grid-template-columns: 150px 1.2fr 1.6fr 150px auto; gap:12px; align-items:start; margin-top:12px; }
    @media (max-width: 900px) { .ajustement { grid-template-columns: 1fr; } }
    .actions { margin-top:20px; }
    .internes { margin-top:24px; padding:16px; border-radius:16px; background:#fffaf0; border:1px solid #f1dfb8; color:#7a4a00; }
    .internes h3 { display:flex; gap:8px; align-items:center; } .internes ul { margin:0; padding-left:20px; display:grid; gap:6px; }

    .doc { max-width:900px; margin:0 auto 24px; padding:32px 40px; }
    .doc-tete { display:flex; gap:24px; align-items:center; border-bottom:3px solid var(--mat-sys-primary-container); padding-bottom:16px; margin-bottom:8px; }
    .doc-tete .logo { width:180px; height:auto; flex:none; } .doc-tete h1 { font-size:1.5rem; } .doc-tete p { margin:4px 0 0; }
    .brouillon { color:#b3402a; font-weight:700; letter-spacing:.05em; }
    .doc-section { margin-top:24px; } .doc-section h2 { color:#07456f; border-bottom:1px solid var(--mat-sys-outline-variant); padding-bottom:4px; }
    .fiche { display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:12px 24px; margin:0 0 8px; }
    .fiche dt { color:var(--mat-sys-on-surface-variant); font-size:.8125rem; } .fiche dd { margin:2px 0 0; font-weight:500; }
    .etiquette { color:var(--mat-sys-on-surface-variant); }
    .central { font-size:2.25rem; font-weight:700; letter-spacing:-.02em; color:#07456f; margin:4px 0 12px; }
    .methode { margin-bottom:12px; } .methode h3 { margin-bottom:4px; } .methode p { margin:4px 0; }
    .ecart { padding:12px 16px; border-left:4px solid #3aa6e6; background:#f2f9fe; border-radius:8px; }
    .texte { white-space:pre-line; }
    .deux { display:grid; grid-template-columns:1fr 1fr; gap:24px; } @media (max-width: 700px) { .deux { grid-template-columns:1fr; } }
    .t { border-collapse:collapse; width:100%; font-size:.875rem; margin-bottom:12px; }
    .t th { text-align:left; color:var(--mat-sys-on-surface-variant); font-weight:500; padding:6px 10px; border-bottom:1px solid var(--mat-sys-outline-variant); }
    .t td { padding:6px 10px; border-bottom:1px solid var(--mat-sys-surface-container); vertical-align:top; }
    .pieces { list-style:none; padding-left:0; columns:2; } .pieces li { break-inside:avoid; margin-bottom:4px; }
    .signature { display:flex; justify-content:space-between; margin-top:24px; min-height:90px; }
    .doc-section, .methode, .signature { break-inside:avoid; }
    @media print { .doc { padding:0; max-width:none; margin:0; } }`,
})
export class DossierPage implements OnInit {
    private readonly api = inject(DossierService);
    private readonly dialog = inject(MatDialog);
    private readonly notif = inject(NotificationService);

    readonly id = input.required<string>();
    protected readonly dossier = signal<DossierEstimationResponse | null>(null);
    protected readonly erreurChargement = signal<ErreurApi | null>(null);
    protected readonly erreur = signal<ErreurApi | null>(null);
    protected readonly envoi = signal(false);
    protected readonly lib = libelle;
    protected readonly pct = formaterPourcentage;
    protected readonly xof = formaterXof;
    protected readonly nombre = formaterNombre;

    protected readonly form = new FormGroup({
        mandant: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(150)] }),
        prixDemande: new FormControl<number | null>(null, [positif]),
        recommandation: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(4000)] }),
        ajustements: new FormArray<AjustementGroup>([]),
    });

    protected readonly mandantSaisi = toSignal(
        this.form.controls.mandant.valueChanges.pipe(map(v => v.trim().length > 0)), { initialValue: false });
    protected readonly aReferences = computed(() => (this.dossier()?.methodes ?? []).some(m => this.references(m) !== null));

    ngOnInit(): void {
        this.api.obtenir(Number(this.id())).subscribe({
            next: d => { this.remplir(d); this.dossier.set(d); },
            error: e => this.erreurChargement.set(enErreurApi(e)),
        });
    }

    private remplir(d: DossierEstimationResponse): void {
        this.form.controls.mandant.setValue(d.identification.mandant ?? '');
        this.form.controls.prixDemande.setValue(d.strategie.prixDemande);
        this.form.controls.recommandation.setValue(d.strategie.recommandation ?? '');
        this.form.controls.ajustements.clear();
        for (const a of d.forces) this.form.controls.ajustements.push(nouvelAjustement('FORCE', a.libelle, a.commentaire ?? '', a.impactPourcent));
        for (const a of d.faiblesses) this.form.controls.ajustements.push(nouvelAjustement('FAIBLESSE', a.libelle, a.commentaire ?? '', a.impactPourcent));
        this.form.markAsPristine();
    }

    protected ajouter(type: TypeAjustement): void { this.form.controls.ajustements.push(nouvelAjustement(type)); this.form.markAsDirty(); }
    protected retirer(i: number): void { this.form.controls.ajustements.removeAt(i); this.form.markAsDirty(); }
    protected imprimer(): void { window.print(); }

    private requete(): SaisieDossierRequest {
        const v = this.form.getRawValue();
        return {
            version: this.dossier()?.version ?? null,
            mandant: v.mandant.trim() || null,
            prixDemande: v.prixDemande,
            recommandation: v.recommandation.trim() || null,
            ajustements: v.ajustements.map(a => ({
                type: a.type, libelle: a.libelle.trim(), commentaire: a.commentaire.trim() || null, impactPourcent: a.impactPourcent,
            })),
        };
    }

    protected enregistrer(): void {
        this.form.markAllAsTouched();
        if (this.form.invalid) { this.erreur.set(new ErreurApi(400, 'Le formulaire contient des champs à corriger.', 'Les champs en rouge sont obligatoires ou invalides.')); return; }
        this.envoi.set(true);
        this.erreur.set(null);
        this.api.saisir(Number(this.id()), this.requete()).subscribe({
            next: d => { this.dossier.set(d); this.form.markAsPristine(); this.envoi.set(false); this.notif.info('Saisie enregistrée.'); },
            error: e => { this.erreur.set(enErreurApi(e)); this.envoi.set(false); },
        });
    }

    protected emettre(): void {
        this.form.markAllAsTouched();
        if (this.form.invalid || !this.mandantSaisi()) {
            this.erreur.set(new ErreurApi(400, 'Le dossier ne peut pas être émis en l’état.', 'Renseignez le nom du client et corrigez les champs en rouge.'));
            return;
        }
        this.dialog.open(ConfirmationDialog, { data: {
                titre: 'Émettre ce dossier ?',
                message: 'La référence est attribuée, les dates et la fourchette de négociation sont figées, et le dossier ne sera plus modifiable.',
                confirmer: 'Émettre' } }).afterClosed().subscribe((ok: string | undefined) => {
            if (ok === undefined) return;
            const id = Number(this.id());
            this.envoi.set(true);
            this.erreur.set(null);
            this.api.saisir(id, this.requete()).pipe(switchMap(() => this.api.emettre(id))).subscribe({
                next: d => { this.dossier.set(d); this.envoi.set(false); this.notif.info('Dossier émis : ' + d.reference); },
                error: e => { this.erreur.set(enErreurApi(e)); this.envoi.set(false); },
            });
        });
    }

    // ---------- Présentation ----------

    protected mot(v: number | null): string {
        if (v == null) return 'non évaluée';
        return v >= SEUILS_JAUGE.elevee ? 'élevée' : v >= SEUILS_JAUGE.moyenne ? 'moyenne' : 'faible';
    }
    protected ecart(f: number): string { return (f > 0 ? '+' : '') + formaterPourcentage(f); }

    protected references(m: DossierMethode): { colonnes: { cle: string; titre: string }[]; lignes: Record<string, unknown>[] } | null {
        const calcul = lireDetail(m.detail).calcul;
        const liste = calcul !== null && typeof calcul === 'object' ? (calcul as Record<string, unknown>)['comparables'] : null;
        if (!Array.isArray(liste) || liste.length === 0) return null;
        return { colonnes: m.methode === 'CAPITALISATION' ? COLONNES_LOYER : COLONNES_VENTE, lignes: liste as Record<string, unknown>[] };
    }
    protected estMontant(cle: string): boolean { return CLES_MONTANT.has(cle) || cle === 'surfaceTerrainM2'; }
    protected cellule(cle: string, v: unknown): string {
        if (v === null || v === undefined || v === '') return '—';
        if (CLES_MONTANT.has(cle)) return formaterXof(Number(v));
        if (cle === 'surfaceTerrainM2') return formaterNombre(Number(v));
        if (cle === 'periodicite') return libelle(String(v));
        return String(v);
    }
}