import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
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
import {
    CorrectionDossierRequest,
    DossierEstimationResponse,
    EstimationResumeResponse,
    RevisionDossier,
    SaisieDossierRequest,
    TypeAjustement,
} from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { BienService, DossierService } from '../../core/services';
import { ConfirmationDialog } from '../../shared/confirmation-dialog';
import { Chargement, ErreurPanneau } from '../../shared/ui';
import { MontantInput } from '../../core/montant-input';
import {formaterPourcentage, libelle} from '../../core/format';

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

/** Saisie du dossier client ; le document lui-même est un fichier Word généré côté serveur. */
@Component({
    selector: 'app-dossier-page',
    imports: [
        RouterLink,
        ReactiveFormsModule,
        MatButtonModule,
        MatFormFieldModule,
        MatIconModule,
        MatInputModule,
        MatProgressSpinnerModule,
        MatSelectModule,
        Chargement,
        ErreurPanneau,
        MontantInput,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @if (erreurChargement()) { <app-erreur-panneau [erreur]="erreurChargement()" /> }
        @else if (!dossier()) { <div class="carte"><app-chargement [nombre]="8" /></div> }
        @else {
            @if (dossier(); as d) {
                <div class="page-entete">
                    <div>
                        <h1>Dossier client · estimation #{{ d.estimationId }}</h1>
                        <p>{{ d.statut === 'EMIS' ? 'Dossier émis (' + d.reference + (d.revision ? ', révision ' + d.revision : '') + ')' : 'Les corrections sont journalisées.' }}</p>
                    </div>
                    <div class="ligne">
                        <a mat-button [routerLink]="['/estimations', d.estimationId]"><mat-icon>arrow_back</mat-icon> Estimation</a>
                        <button mat-flat-button (click)="telecharger()" [disabled]="envoi() || telechargement()">
                            @if (telechargement()) { <mat-spinner diameter="18" /> } @else { <ng-container><mat-icon>download</mat-icon> Télécharger le dossier Word</ng-container> }
                        </button>
                    </div>
                </div>

                <app-erreur-panneau [erreur]="erreurTelechargement()" />

                <section class="carte synthese" [class.alerte]="d.syntheseMethodes.moinsDeTroisMethodes">
                    <h2><mat-icon>{{ d.syntheseMethodes.moinsDeTroisMethodes ? 'info' : 'verified' }}</mat-icon> Méthodes appliquées</h2>
                    <p><strong>{{ d.syntheseMethodes.message }}</strong></p>
                    <ul>@for (m of d.syntheseMethodes.methodes; track m.methode) {
                        <li><strong>{{ m.titre }}</strong> — {{ libelleStatut(m.statut) }} : {{ m.motif }}</li> }</ul>
                    @if (d.syntheseMethodes.moinsDeTroisMethodes) {
                        <p class="discret">Un encart « À noter » figurera dans le document remis au client.</p>
                    }
                </section>

                @if (d.criteres; as cr) {
                    <section class="carte">
                        <h2>Critères qualitatifs retenus</h2>
                        <ul>@for (l of cr.lignes; track $index) {
                            <li><strong>{{ l.libelle }}</strong> ({{ signe(l.coefficient) }}) : {{ l.justification }}@if (l.commentaire) { · {{ l.commentaire }} }</li> }</ul>
                        @if (cr.facteur != null) { <p class="discret">Facteur appliqué à la valeur de marché : × {{ cr.facteur }}</p> }
                    </section>
                }
                
                @if (d.statut === 'BROUILLON' || d.statut === 'EMIS') {
                    <section class="carte">
                        <h2>{{ d.statut === 'EMIS' ? 'Corriger le dossier émis' : 'Saisie du dossier' }}</h2>
                        <form [formGroup]="form" (ngSubmit)="enregistrer()" novalidate>
                            <div class="grille">
                                <mat-form-field class="double"><mat-label>Nom du client (mandant)</mat-label>
                                    <input matInput formControlName="mandant" maxlength="150" placeholder="Ex. Mr Ama" />
                                    <mat-hint>Obligatoire pour émettre. Civilité incluse ; plusieurs mandants : « Mr X et Mme Y ».</mat-hint></mat-form-field>
                                <mat-form-field><mat-label>Prix demandé par le client (XOF, facultatif)</mat-label>
                                    <input matInput type="text" inputmode="decimal" montant formControlName="prixDemande" />
                                    @if (form.controls.prixDemande.invalid) { <mat-error>Indiquez un prix strictement positif.</mat-error> }</mat-form-field>
                            </div>

                            <mat-form-field class="plein"><mat-label>Environnement du bien</mat-label>
                                <textarea matInput rows="5" formControlName="descriptionEnvironnement" maxlength="4000"></textarea>
                                <mat-hint>{{ d.contexteSecteur ? 'Laissé vide, la description du secteur du quartier sera reprise.' : 'Aucune description de secteur pour ce quartier : laissé vide, le Word contiendra une zone « À compléter ».' }}</mat-hint>
                                <mat-hint align="end">{{ form.controls.descriptionEnvironnement.value.length }}/4000</mat-hint></mat-form-field>

                            <mat-form-field class="plein"><mat-label>Recommandation de l’agence (vendre ou louer, prix d’affichage…)</mat-label>
                                <textarea matInput rows="6" formControlName="recommandation" maxlength="4000"></textarea>
                                <mat-hint align="end">{{ form.controls.recommandation.value.length }}/4000</mat-hint></mat-form-field>

                            <div class="ligne entete-liste"><h3>Observations </h3><span class="espace"></span>
                                <button mat-stroked-button type="button" (click)="ajouter('FORCE')"><mat-icon>add</mat-icon> Force</button>
                                <button mat-stroked-button type="button" (click)="ajouter('FAIBLESSE')"><mat-icon>add</mat-icon> Faiblesse</button></div>
                            <p class="discret">Observations libres, sans effet sur le prix. Les critères chiffrés se saisissent sur le bien.</p>
                            @for (g of form.controls.ajustements.controls; track g; let i = $index) {
                                <div class="ajustement" [formGroup]="g">
                                    <mat-form-field><mat-label>Type</mat-label><mat-select formControlName="type">
                                        <mat-option value="FORCE">Force</mat-option><mat-option value="FAIBLESSE">Faiblesse</mat-option></mat-select></mat-form-field>
                                    <mat-form-field><mat-label>Élément</mat-label><input matInput formControlName="libelle" maxlength="150" />
                                        @if (g.controls.libelle.invalid && g.controls.libelle.touched) { <mat-error>Champ obligatoire.</mat-error> }</mat-form-field>
                                    <mat-form-field><mat-label>Commentaire</mat-label><input matInput formControlName="commentaire" maxlength="500" /></mat-form-field>
                                    <button mat-icon-button type="button" aria-label="Retirer cet élément" (click)="retirer(i)"><mat-icon>delete_outline</mat-icon></button>
                                </div>
                            }

                            @if (d.statut === 'EMIS') {
                                <mat-form-field class="plein"><mat-label>Motif de la correction (obligatoire)</mat-label>
                                    <input matInput formControlName="motif" maxlength="500" />
                                    <mat-hint>Conservé dans le journal des révisions avec les anciennes et nouvelles valeurs.</mat-hint></mat-form-field>
                            }

                            <app-erreur-panneau [erreur]="erreur()" />
                            <div class="ligne actions">
                                <span class="espace"></span>
                                <button mat-stroked-button type="submit" [disabled]="envoi()">{{ d.statut === 'EMIS' ? 'Enregistrer la correction' : 'Enregistrer' }}</button>
                                @if (d.statut === 'BROUILLON') {
                                    <button mat-flat-button type="button" [disabled]="envoi() || !mandantSaisi()" (click)="emettre()"
                                            [title]="mandantSaisi() ? '' : 'Renseignez le nom du client pour émettre'">
                                        @if (envoi()) { <mat-spinner diameter="18" /> } @else { <ng-container><mat-icon>verified</mat-icon> Émettre le dossier</ng-container> }
                                    </button>
                                }
                            </div>
                        </form>

                        @if (revisions().length) {
                            <div class="internes">
                                <h3><mat-icon>history</mat-icon> Journal des révisions</h3>
                                <ul>@for (r of revisions(); track $index) {
                                    <li><strong>Révision {{ r.numero }}</strong> · {{ lib(r.champ) }} : « {{ r.ancienneValeur ?? '∅' }} » → « {{ r.nouvelleValeur ?? '∅' }} »
                                        · {{ r.modifiePar }}, {{ dateFr(r.date) }} · motif : {{ r.motif }}</li> }</ul>
                            </div>
                        }

                        @if (d.avertissementsInternes.length) {
                            <div class="internes">
                                <h3><mat-icon>visibility_off</mat-icon> À relire avant émission (absent du document client)</h3>
                                <ul>@for (a of d.avertissementsInternes; track $index) { <li>{{ a }}</li> }</ul>
                            </div>
                        }
                    </section>
                }

                @if (d.statut === 'REMPLACE' && d.remplacement; as r) {
                    <section class="carte avert">
                        <h2><mat-icon>swap_horiz</mat-icon> Dossier remplacé</h2>
                        <p>Ce dossier ne doit plus être remis au client. Il est remplacé par l’estimation n° {{ r.nouvelleEstimationId }}
                            ({{ r.par }}, {{ dateFr(r.date) }}). Motif : {{ r.motif }}</p>
                        <a mat-stroked-button [routerLink]="['/estimations', r.nouvelleEstimationId, 'dossier']">Ouvrir le nouveau dossier</a>
                    </section>
                }

                @if (d.statut === 'EMIS') {
                    <section class="carte">
                        <h2>Remplacer ce dossier</h2>
                        <p class="discret">Si le bien a été corrigé : calculez une nouvelle estimation, puis marquez ce dossier comme remplacé.</p>
                        @if (estimationsPlusRecentes().length === 0) {
                            <p class="discret">Aucune estimation plus récente pour ce bien.</p>
                        } @else {
                            <div class="grille">
                                <mat-form-field><mat-label>Nouvelle estimation</mat-label>
                                    <mat-select [formControl]="nouvelleEstimation">
                                        @for (e of estimationsPlusRecentes(); track e.id) {
                                            <mat-option [value]="e.id">#{{ e.id }} · {{ e.dateCreation.slice(0, 10) }}</mat-option> }
                                    </mat-select></mat-form-field>
                                <mat-form-field><mat-label>Motif du remplacement (obligatoire)</mat-label>
                                    <input matInput [formControl]="motifRemplacement" maxlength="500" /></mat-form-field>
                            </div>
                            <button mat-stroked-button type="button" [disabled]="envoi()" (click)="remplacer()">Marquer comme remplacé</button>
                        }
                    </section>
                }
            }
        }`,
    styles: `
      .double { grid-column: span 2; } @media (max-width: 600px) { .double { grid-column: auto; } }
      .plein { width:100%; margin-top:16px; }
      .entete-liste { margin-top:20px; } .entete-liste h3 { margin:0; }
      .ajustement { display:grid; grid-template-columns: 150px 1.2fr 1.6fr 150px auto; gap:12px; align-items:start; margin-top:12px; }
      @media (max-width: 900px) { .ajustement { grid-template-columns: 1fr; } }
      .actions { margin-top:20px; }
      .synthese h2 { display:flex; gap:8px; align-items:center; font-size:1.0625rem; } .synthese ul { margin:8px 0; padding-left:20px; display:grid; gap:6px; }
      .synthese.alerte { background:#fffaf0; border-color:#f1dfb8; }
      .internes { margin-top:24px; padding:16px; border-radius:16px; background:#fffaf0; border:1px solid #f1dfb8; color:#7a4a00; }
      .internes h3 { display:flex; gap:8px; align-items:center; } .internes ul { margin:0; padding-left:20px; display:grid; gap:6px; }
      .avert { background:#fffaf0; border-color:#f1dfb8; } .avert h2 { display:flex; gap:8px; align-items:center; font-size:1.0625rem; }
      .ajustement { grid-template-columns: 150px 1.2fr 1.6fr auto; }
    `,
})
export class DossierPage implements OnInit {
    private readonly api = inject(DossierService);
    private readonly dialog = inject(MatDialog);
    private readonly notif = inject(NotificationService);

    readonly id = input.required<string>();
    protected readonly dossier = signal<DossierEstimationResponse | null>(null);
    protected readonly erreurChargement = signal<ErreurApi | null>(null);
    protected readonly erreur = signal<ErreurApi | null>(null);
    protected readonly erreurTelechargement = signal<ErreurApi | null>(null);
    protected readonly envoi = signal(false);
    protected readonly telechargement = signal(false);
    protected readonly revisions = signal<RevisionDossier[]>([]);
    protected readonly lib = libelle;
    protected dateFr(iso: string): string { return new Date(iso).toLocaleString('fr-FR'); }
    private chargerRevisions(): void {
        this.api.revisions(Number(this.id())).subscribe({ next: r => this.revisions.set(r), error: () => this.revisions.set([]) });
    }
    private readonly biensApi = inject(BienService);
    protected readonly estimationsPlusRecentes = signal<EstimationResumeResponse[]>([]);
    protected readonly nouvelleEstimation = new FormControl<number | null>(null);
    protected readonly motifRemplacement = new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] });

    protected readonly form = new FormGroup({
        mandant: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(150)] }),
        prixDemande: new FormControl<number | null>(null, [positif]),
        descriptionEnvironnement: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(4000)] }),
        recommandation: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(4000)] }),
        ajustements: new FormArray<AjustementGroup>([]),
        motif: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] }),
    });

    protected readonly mandantSaisi = toSignal(
        this.form.controls.mandant.valueChanges.pipe(map(v => v.trim().length > 0)), { initialValue: false });

    protected signe(v: number): string { return (v > 0 ? '+' : '') + formaterPourcentage(v); }
    ngOnInit(): void {
        this.api.obtenir(Number(this.id())).subscribe({
            next: d => { this.remplir(d); this.dossier.set(d); this.chargerEstimationsPlusRecentes(d); },
            error: e => this.erreurChargement.set(enErreurApi(e)),
        });
        this.chargerRevisions();
    }

    private remplir(d: DossierEstimationResponse): void {
        this.form.controls.mandant.setValue(d.identification.mandant ?? '');
        this.form.controls.prixDemande.setValue(d.strategie.prixDemande);
        this.form.controls.descriptionEnvironnement.setValue(d.descriptionEnvironnement ?? '');
        this.form.controls.recommandation.setValue(d.strategie.recommandation ?? '');
        this.form.controls.ajustements.clear();
        for (const a of d.forces) this.form.controls.ajustements.push(nouvelAjustement('FORCE', a.libelle, a.commentaire ?? '', a.impactPourcent));
        for (const a of d.faiblesses) this.form.controls.ajustements.push(nouvelAjustement('FAIBLESSE', a.libelle, a.commentaire ?? '', a.impactPourcent));
        this.form.markAsPristine();
        this.form.controls.mandant.updateValueAndValidity();
    }

    protected ajouter(type: TypeAjustement): void { this.form.controls.ajustements.push(nouvelAjustement(type)); this.form.markAsDirty(); }
    protected retirer(i: number): void { this.form.controls.ajustements.removeAt(i); this.form.markAsDirty(); }

    protected libelleStatut(s: string): string {
        return ({
            APPLIQUEE: 'Appliquée',
            NON_APPLICABLE: 'Non applicable',
            DONNEES_INSUFFISANTES: 'Non appliquée',
            DESACTIVEE: 'Non retenue',
            SANS_ESTIMATEUR: 'Indisponible',
            NON_PRECISE: 'Non appliquée',
        } as Record<string, string>)[s] ?? s;
    }

    private requete(): SaisieDossierRequest {
        const v = this.form.getRawValue();
        return {
            version: this.dossier()?.version ?? null,
            mandant: v.mandant.trim() || null,
            prixDemande: v.prixDemande,
            recommandation: v.recommandation.trim() || null,
            descriptionEnvironnement: v.descriptionEnvironnement.trim() || null,
            ajustements: v.ajustements.map(a => ({
                type: a.type, libelle: a.libelle.trim(), commentaire: a.commentaire.trim() || null, impactPourcent: null,
            })),
        };
    }

    protected enregistrer(): void {
        if (this.dossier()?.statut === 'EMIS') { this.corriger(); return; }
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
                message: 'La référence est attribuée, les dates, la fourchette de négociation et le texte d’environnement sont figés, et le dossier ne sera plus modifiable.',
                confirmer: 'Émettre',
            } }).afterClosed().subscribe((ok: string | undefined) => {
            if (ok === undefined) return;
            const id = Number(this.id());
            this.envoi.set(true);
            this.erreur.set(null);
            this.api.saisir(id, this.requete()).pipe(switchMap(() => this.api.emettre(id))).subscribe({
                next: d => { this.dossier.set(d); this.form.markAsPristine(); this.envoi.set(false); this.notif.info('Dossier émis : ' + d.reference); },
                error: e => { this.erreur.set(enErreurApi(e)); this.envoi.set(false); },
            });
        });
    }

    /** Le Word reflète la saisie ENREGISTRÉE : en brouillon modifié, on enregistre d'abord. */
    protected telecharger(): void {
        const d = this.dossier();
        if (!d) return;
        this.erreurTelechargement.set(null);
        if (d.statut === 'BROUILLON' && this.form.dirty) {
            this.form.markAllAsTouched();
            if (this.form.invalid) { this.erreur.set(new ErreurApi(400, 'Corrigez les champs en rouge avant de télécharger.')); return; }
            this.telechargement.set(true);
            this.api.saisir(Number(this.id()), this.requete()).pipe(
                switchMap(maj => { this.dossier.set(maj); this.form.markAsPristine(); return this.api.telecharger(Number(this.id())); }),
            ).subscribe({ next: b => this.enregistrerFichier(b), error: e => this.echecTelechargement(e) });
            return;
        }
        this.telechargement.set(true);
        this.api.telecharger(Number(this.id())).subscribe({ next: b => this.enregistrerFichier(b), error: e => this.echecTelechargement(e) });
    }

    private enregistrerFichier(blob: Blob): void {
        const d = this.dossier();
        const nom = d?.reference ? `Dossier-${d.reference}.docx` : `Dossier-estimation-${this.id()}-brouillon.docx`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = nom;
        a.click();
        URL.revokeObjectURL(url);
        this.telechargement.set(false);
    }

    private echecTelechargement(e: unknown): void {
        this.erreurTelechargement.set(enErreurApi(e));
        this.telechargement.set(false);
    }

    protected corriger(): void {
        this.form.markAllAsTouched();
        if (this.form.invalid || !this.mandantSaisi()) {
            this.erreur.set(new ErreurApi(400, 'Corrigez les champs en rouge.', 'Le nom du client est obligatoire.'));
            return;
        }
        const motif = this.form.controls.motif.value.trim();
        if (!motif) { this.erreur.set(new ErreurApi(400, 'Indiquez le motif de la correction.')); return; }
        const req: CorrectionDossierRequest = { ...this.requete(), motif };
        this.envoi.set(true);
        this.erreur.set(null);
        this.api.corriger(Number(this.id()), req).subscribe({
            next: d => {
                this.dossier.set(d); this.remplir(d); this.form.controls.motif.setValue('');
                this.envoi.set(false); this.chargerRevisions(); this.notif.info('Correction enregistrée (révision ' + d.revision + ').');
            },
            error: e => { this.erreur.set(enErreurApi(e)); this.envoi.set(false); },
        });
    }

    private chargerEstimationsPlusRecentes(d: DossierEstimationResponse): void {
        if (d.statut !== 'EMIS') { this.estimationsPlusRecentes.set([]); return; }
        this.biensApi.historiqueEstimations(d.identification.bienId).subscribe({
            next: l => this.estimationsPlusRecentes.set(l.filter(e => e.id > d.estimationId)),
            error: () => this.estimationsPlusRecentes.set([]),
        });
    }

    protected remplacer(): void {
        const nouvelle = this.nouvelleEstimation.value;
        const motif = this.motifRemplacement.value.trim();
        if (nouvelle == null || !motif) {
            this.erreur.set(new ErreurApi(400, 'Choisissez la nouvelle estimation et indiquez le motif.'));
            return;
        }
        this.dialog.open(ConfirmationDialog, { data: {
                titre: 'Marquer ce dossier comme remplacé ?',
                message: 'Le dossier restera consultable mais ne devra plus être remis au client. Cette action est définitive.',
                confirmer: 'Remplacer',
            } }).afterClosed().subscribe((ok: string | undefined) => {
            if (ok === undefined) return;
            this.envoi.set(true);
            this.erreur.set(null);
            this.api.remplacer(Number(this.id()), { nouvelleEstimationId: nouvelle, motif }).subscribe({
                next: d => { this.dossier.set(d); this.envoi.set(false); this.notif.info('Dossier marqué comme remplacé.'); },
                error: e => { this.erreur.set(enErreurApi(e)); this.envoi.set(false); },
            });
        });
    }
}
