import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { ErreurApi, enErreurApi } from '../../core/erreur-api';
import { libelle } from '../../core/format';
import { ParametreResponse, TypeParametreResponse } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { ParametrageService } from '../../core/services';
import { ConfirmationDialog } from '../../shared/confirmation-dialog';
import { Chargement, ErreurPanneau, EtatVide } from '../../shared/ui';
import { HistoriqueListe } from './historique-liste';
import { ParametreFormDialog } from './parametre-form-dialog';
import {MatFormField, MatFormFieldModule, MatLabel} from '@angular/material/form-field';
import {MatInput, MatInputModule} from '@angular/material/input';


/** Minuscules sans accents, pour une recherche tolérante. */
function normaliser(texte: string): string {
    return texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

@Component({
    selector: 'app-historique-dialog',
    imports: [HistoriqueListe, MatButtonModule, MatIconModule, MatDialogModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="entete"><h2>Historique · {{ data.reference }}</h2><span class="espace"></span>
            <button mat-icon-button mat-dialog-close aria-label="Fermer"><mat-icon>close</mat-icon></button></div>
        <div class="corps"><app-historique-liste [type]="data.type" [id]="data.id" (restaure)="ref.close(true)" /></div>`,
    styles: `
      .entete {
        display:flex;
        align-items:center;
        padding:12px 12px 0 24px;
      }
      .entete h2 {
        margin:0;
      }
      .corps {
        padding:8px 24px 24px;
        min-width:min(900px, 90vw);
      }
    `,
})
export class HistoriqueDialog {
    protected readonly data = inject<{ type: string; id: number; reference: string }>(MAT_DIALOG_DATA);
    protected readonly ref = inject(MatDialogRef<HistoriqueDialog, boolean>);
}

@Component({
    selector: 'app-parametrage-page',
    imports: [DecimalPipe, MatTableModule, MatButtonModule, MatIconModule, MatChipsModule, MatSlideToggleModule, MatTooltipModule, Chargement, EtatVide, ErreurPanneau, MatExpansionModule, NgTemplateOutlet, MatFormField, MatLabel, MatInput],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="page-entete">
            <div><h1>Paramétrage</h1><p>Toutes les valeurs de calcul sont modifiables ici, à tout moment ; chaque changement est historisé.</p></div>
        </div>

        @if (erreur()) { <app-erreur-panneau [erreur]="erreur()" /> }
        @else if (chargementTypes()) { <div class="carte"><app-chargement [nombre]="5" /></div> }
        @else {
            <mat-chip-listbox class="types" aria-label="Type de paramètre">
                @for (t of types(); track t.type) {
                    <mat-chip-option [selected]="t.type === typeCourant()" (selectionChange)="$event.selected && choisir(t.type)">{{ lib(t.type) }}</mat-chip-option>
                }
            </mat-chip-listbox>

            @if (definition(); as def) {
                <div class="carte">
                    <div class="ligne barre">
                        <h2>{{ lib(def.type) }}</h2>
                        <mat-form-field class="recherche">
                            <mat-label>Rechercher</mat-label>
                            <mat-icon matPrefix>search</mat-icon>
                            <input matInput type="search" autocomplete="off" [value]="recherche()"
                                   (input)="recherche.set($any($event.target).value)"
                                   [placeholder]="aLocalites() ? 'Quartier, ville, localité, code…' : 'Libellé, code, clé…'" />
                            @if (recherche()) {
                                <button mat-icon-button matSuffix type="button" aria-label="Effacer la recherche" (click)="recherche.set('')">
                                    <mat-icon>close</mat-icon></button>
                            }
                        </mat-form-field>
                        @if (recherche() && lignes().length > 0) {
                            <span class="discret" role="status">{{ lignesFiltrees().length }} / {{ lignes().length }}</span>
                        }
                        <span class="espace"></span>
                        @if (aActivation()) {
                            <mat-slide-toggle [checked]="actifsSeulement()" (change)="basculerActifs($event.checked)">Actifs seulement</mat-slide-toggle>
                        }
                        <button mat-flat-button (click)="ouvrir(null)"><mat-icon>add</mat-icon> Nouveau</button>
                    </div>

                    @if (chargementLignes()) { <app-chargement [nombre]="6" /> }
                    @else if (lignes().length === 0) {
                        <app-etat-vide icone="tune" [titre]="'Aucun élément pour « ' + lib(def.type) + ' »'"
                                       message="Les estimations ne pourront pas s’appuyer sur ce paramètre tant qu’il n’est pas renseigné.">
                            <button mat-flat-button (click)="ouvrir(null)"><mat-icon>add</mat-icon> Créer le premier</button>
                        </app-etat-vide>
                    } @else if (lignesFiltrees().length === 0) {
                        <app-etat-vide icone="search_off" titre="Aucun résultat"
                                       [message]="'Aucun élément ne correspond à « ' + recherche() + ' ».'">
                            <button mat-stroked-button (click)="recherche.set('')">Effacer la recherche</button>
                        </app-etat-vide>
                    } @else if (groupe()) {
                        <ng-container *ngTemplateOutlet="tableau; context: { $implicit: courantes() }" />
                        @if (avancees().length > 0) {
                            <mat-expansion-panel class="avance">
                                <mat-expansion-panel-header>
                                    <mat-panel-title>Réglages avancés ({{ avancees().length }})</mat-panel-title>
                                    <mat-panel-description>Valeurs par défaut</mat-panel-description>
                                </mat-expansion-panel-header>
                                <p class="alerte-avance">Ces réglages pilotent la mécanique interne du calcul. Ne les modifiez que si vous savez pourquoi : chaque changement est historisé et restaurable.</p>
                                <ng-container *ngTemplateOutlet="tableau; context: { $implicit: avancees() }" />
                            </mat-expansion-panel>
                        }
                    } @else {
                        <ng-container *ngTemplateOutlet="tableau; context: { $implicit: lignesFiltrees() }" />
                    }
                    <ng-template #tableau let-donnees>
                        <div class="table-defilante">
                            <table mat-table [dataSource]="donnees" multiTemplateDataRows>
                                @for (c of def.champs; track c.nom) {
                                    <ng-container [matColumnDef]="c.nom">
                                        <th mat-header-cell *matHeaderCellDef>{{ lib(c.nom) }}</th>
                                        <td mat-cell *matCellDef="let l" [class.montant]="c.genre === 'DECIMAL'" [class.long]="c.nom === 'description'">
                                            @if (c.nom === 'localites') {
                                                @let n = liste(l.valeurs[c.nom]).length;
                                                @if (n === 0) { — }
                                                @else {
                                                    <button mat-button type="button" (click)="basculerLocalites(l.id)"
                                                            [attr.aria-expanded]="localitesOuvertes(l.id)">
                                                        <mat-icon>{{ localitesOuvertes(l.id) ? 'expand_less' : 'expand_more' }}</mat-icon>
                                                        {{ n }} {{ n > 1 ? 'localités' : 'localité' }}
                                                    </button>
                                                }
                                            } @else {
                                                @switch (c.genre) {
                                                    @case ('BOOLEEN') {
                                                        <span class="puce" [class.ok]="l.valeurs[c.nom] === true && c.activation">{{ l.valeurs[c.nom] === true ? 'Oui' : 'Non' }}</span>
                                                    }
                                                    @case ('DECIMAL') { {{ l.valeurs[c.nom] == null ? '—' : (l.valeurs[c.nom] | number:'1.0-6':'fr') }} }
                                                    @case ('ENUMERATION') { {{ lib(l.valeurs[c.nom]) }} }
                                                    @default { {{ l.valeurs[c.nom] ?? '—' }} }
                                                }
                                            }
                                        </td>
                                    </ng-container>
                                }
                                <ng-container matColumnDef="actions" stickyEnd>
                                    <th mat-header-cell *matHeaderCellDef></th>
                                    <td mat-cell *matCellDef="let l">
                                        <button mat-icon-button matTooltip="Modifier" aria-label="Modifier" (click)="ouvrir(l)"><mat-icon>edit</mat-icon></button>
                                        <button mat-icon-button matTooltip="Historique" aria-label="Historique" (click)="historique(l)"><mat-icon>history</mat-icon></button>
                                        @if (aActivation()) {
                                            <button mat-icon-button [matTooltip]="estActif(l) ? 'Désactiver' : 'Réactiver'" [attr.aria-label]="estActif(l) ? 'Désactiver' : 'Réactiver'" (click)="basculerActivation(l)">
                                                <mat-icon>{{ estActif(l) ? 'toggle_on' : 'toggle_off' }}</mat-icon></button>
                                        }
                                    </td>
                                </ng-container>
                                <ng-container matColumnDef="detail">
                                    <td mat-cell *matCellDef="let l" [attr.colspan]="colonnes().length">
                                        @if (aLocalites() && localitesOuvertes(l.id)) {
                                            <div class="localites">
                                                <span class="etiquette">Localités rattachées</span>
                                                <mat-chip-set aria-label="Localités rattachées">
                                                    @for (loc of liste(l.valeurs['localites']); track loc) {
                                                        <mat-chip>{{ loc }}</mat-chip>
                                                    }
                                                </mat-chip-set>
                                            </div>
                                        }
                                    </td>
                                </ng-container>
                                <tr mat-header-row *matHeaderRowDef="colonnes()"></tr>
                                <tr mat-row *matRowDef="let row; columns: colonnes()" [class.inactif]="!estActif(row)"></tr>
                                <tr mat-row *matRowDef="let row; columns: ['detail']" class="ligne-detail"
                                    [class.ferme]="!aLocalites() || !localitesOuvertes(row.id)"></tr>
                            </table>
                        </div>
                    </ng-template>
                </div>
            }
        }`,
    styles: `
      .types {
        margin-bottom: 16px;
      }

      .barre {
        margin-bottom: 12px;
      }

      .barre h2 {
        margin: 0;
      }

      .avance {
        margin-top: 16px;
      }

      .alerte-avance {
        margin: 0 0 12px;
        color: var(--mat-sys-on-surface-variant);
      }

      td.long {
        min-width: 280px;
        max-width: 460px;
        white-space: normal;
      }

      tr.ligne-detail.ferme {
        display: none;
      }

      tr.ligne-detail td {
        padding-top: 0;
      }

      .localites {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
        padding: 4px 0 12px;
      }

      .localites .etiquette {
        color: var(--mat-sys-on-surface-variant);
      }

      
    `,
})
export class ParametragePage {
    private readonly api = inject(ParametrageService);
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly dialog = inject(MatDialog);
    private readonly notif = inject(NotificationService);
    private readonly destroyRef = inject(DestroyRef);

    protected readonly types = signal<TypeParametreResponse[]>([]);
    protected readonly typeCourant = signal<string | null>(null);
    protected readonly lignes = signal<ParametreResponse[]>([]);
    protected readonly actifsSeulement = signal(false);
    protected readonly chargementTypes = signal(true);
    protected readonly chargementLignes = signal(false);
    protected readonly erreur = signal<ErreurApi | null>(null);
    /** Identifiants des lignes dont la liste de localités est dépliée. */
    protected readonly ouvertes = signal<ReadonlySet<number>>(new Set());

    protected readonly recherche = signal('');

    /** Lignes filtrées : chaque mot saisi doit apparaître dans au moins une valeur de la ligne. */
    protected readonly lignesFiltrees = computed(() => {
        const mots = normaliser(this.recherche()).split(/\s+/).filter(m => m.length > 0);
        if (mots.length === 0) return this.lignes();
        return this.lignes().filter(l => {
            const texte = normaliser(Object.values(l.valeurs)
                .filter(v => typeof v === 'string' || typeof v === 'number')
                .join(' '));
            return mots.every(m => texte.includes(m));
        });
    });

    protected readonly lib = libelle;

    protected readonly definition = computed(() => this.types().find(t => t.type === this.typeCourant()) ?? null);
    protected readonly champActivation = computed(() => this.definition()?.champs.find(c => c.activation) ?? null);
    protected readonly aActivation = computed(() => this.champActivation() != null);
    /** Ligne dépliante : seulement si la définition expose un champ « localites » (quartiers). */
    protected readonly aLocalites = computed(() => this.definition()?.champs.some(c => c.nom === 'localites') ?? false);
    /** Regroupement courant / avancé : seulement si la définition expose un champ « niveau » (paramètres globaux). */
    protected readonly groupe = computed(() => this.definition()?.champs.some(c => c.nom === 'niveau') ?? false);
    protected readonly courantes = computed(() => this.lignesFiltrees().filter(l => l.valeurs['niveau'] !== 'AVANCE'));
    protected readonly avancees = computed(() => this.lignesFiltrees().filter(l => l.valeurs['niveau'] === 'AVANCE'));
    protected readonly colonnes = computed(() => {
        const noms = (this.definition()?.champs ?? [])
            .map(c => c.nom)
            .filter(n => !(this.groupe() && n === 'niveau')); // le niveau est exprimé par le regroupement
        return [...noms, 'actions'];
    });

    constructor() {
        this.api.types().subscribe({
            next: t => {
                this.types.set(t);
                this.chargementTypes.set(false);
                this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(p => this.surParametres(p));
            },
            error: e => { this.erreur.set(enErreurApi(e)); this.chargementTypes.set(false); },
        });
    }

    private surParametres(p: ParamMap): void {
        const demande = p.get('type');
        const type = this.types().some(t => t.type === demande) ? demande : (this.types()[0]?.type ?? null);
        if (type !== this.typeCourant()) { this.typeCourant.set(type); this.ouvertes.set(new Set()); this.recherche.set(''); this.charger(); }
        const creer = p.get('creer');
        if (creer && this.definition()) {
            this.ouvrir(null, { cle: creer });
            this.router.navigate([], { queryParams: { creer: null }, queryParamsHandling: 'merge', replaceUrl: true });
        }
    }

    protected choisir(type: string): void {
        this.router.navigate([], { queryParams: { type }, queryParamsHandling: 'merge' });
    }
    protected basculerActifs(v: boolean): void { this.actifsSeulement.set(v); this.charger(); }

    protected charger(): void {
        const type = this.typeCourant();
        if (!type) return;
        this.chargementLignes.set(true);
        this.api.lister(type, this.actifsSeulement()).subscribe({
            next: l => { this.lignes.set(l); this.chargementLignes.set(false); this.erreur.set(null); },
            error: e => { this.erreur.set(enErreurApi(e)); this.chargementLignes.set(false); },
        });
    }

    /** Découpe un texte « A;B;C » en liste de noms (vides ignorés). */
    protected liste(valeur: unknown): string[] {
        return typeof valeur === 'string'
            ? valeur.split(';').map(s => s.trim()).filter(s => s.length > 0)
            : [];
    }

    protected localitesOuvertes(id: number): boolean { return this.ouvertes().has(id); }

    protected basculerLocalites(id: number): void {
        const suivant = new Set(this.ouvertes());
        if (!suivant.delete(id)) suivant.add(id);
        this.ouvertes.set(suivant);
    }

    protected estActif(l: ParametreResponse): boolean {
        const c = this.champActivation();
        return c ? l.valeurs[c.nom] === true : true;
    }

    protected ouvrir(item: ParametreResponse | null, prefill?: Record<string, string>): void {
        const definition = this.definition();
        if (!definition) return;
        this.dialog.open(ParametreFormDialog, { data: { definition, item, prefill }, maxWidth: '95vw', autoFocus: 'first-tabbable' })
            .afterClosed().subscribe((r: ParametreResponse | undefined) => {
            if (r) { this.notif.info(item ? 'Paramètre modifié.' : 'Paramètre créé.'); this.charger(); }
        });
    }

    protected historique(l: ParametreResponse): void {
        const reference = String(l.valeurs['code'] ?? l.valeurs['cle'] ?? `#${l.id}`);
        this.dialog.open(HistoriqueDialog, { data: { type: l.type, id: l.id, reference }, maxWidth: '95vw' })
            .afterClosed().subscribe(() => this.charger());
    }

    protected basculerActivation(l: ParametreResponse): void {
        const champ = this.champActivation();
        if (!champ) return;
        const desactiver = this.estActif(l);
        this.dialog.open(ConfirmationDialog, { data: {
                titre: desactiver ? 'Désactiver ce paramètre ?' : 'Réactiver ce paramètre ?',
                message: desactiver
                    ? 'Il ne pourra plus être choisi pour de nouveaux biens. Rien n’est supprimé et l’opération est historisée.'
                    : 'Il pourra de nouveau être utilisé.',
                confirmer: desactiver ? 'Désactiver' : 'Réactiver', avecMotif: true } })
            .afterClosed().subscribe((motif: string | undefined) => {
            if (motif === undefined) return;
            this.api.modifier(l.type, l.id, { version: l.version, valeurs: { [champ.nom]: String(!desactiver) }, motif: motif || null })
                .subscribe({ next: () => { this.notif.info('Paramètre mis à jour.'); this.charger(); }, error: e => this.notif.erreur(e) });
        });
    }
}