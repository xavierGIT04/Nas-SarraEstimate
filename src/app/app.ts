import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, computed, inject, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { IdentiteService } from './core/identite.service';
import { IdentiteDialog } from './shared/identite-dialog';

@Component({
    selector: 'app-root',
    imports: [RouterOutlet, RouterLink, RouterLinkActive, MatSidenavModule, MatToolbarModule, MatListModule, MatIconModule, MatButtonModule],
    templateUrl: './app.html',
    styleUrl: './app.scss',
})
export class App {
    private readonly dialog = inject(MatDialog);
    private readonly router = inject(Router);
    protected readonly identite = inject(IdentiteService);
    private readonly sidenav = viewChild.required(MatSidenav);

    /** Sous 960 px (tablette portrait, mobile) le menu devient un tiroir. */
    protected readonly compact = toSignal(
        inject(BreakpointObserver).observe('(max-width: 959.98px)').pipe(map(r => r.matches)), { initialValue: false });
    protected readonly mode = computed(() => (this.compact() ? 'over' : 'side'));

    protected readonly liens = [
        { route: '/biens', icone: 'home_work', texte: 'Biens et estimations', exact: true },
        { route: '/biens/nouveau', icone: 'add_home', texte: 'Nouveau bien', exact: true },
        { route: '/annonces', icone: 'campaign', texte: 'Annonces de marché', exact: false },
        { route: '/transactions', icone: 'receipt_long', texte: 'Transactions', exact: false },
        { route: '/ventes', icone: 'sell', texte: 'Ventes du marché', exact: false },
        { route: '/apprentissage', icone: 'model_training', texte: 'Apprentissage', exact: false },
        { route: '/parametrage', icone: 'tune', texte: 'Paramétrage', exact: true },
        { route: '/parametrage/historique', icone: 'history', texte: 'Historique des paramètres', exact: true },
    ];

    constructor() {
        if (!this.identite.nom()) this.changerAgent(true);
        this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => {
            if (this.compact()) this.sidenav().close();
        });
    }

    protected changerAgent(obligatoire = false): void {
        this.dialog.open(IdentiteDialog, { disableClose: obligatoire, width: '440px' });
    }
}
