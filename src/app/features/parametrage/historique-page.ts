import { ChangeDetectionStrategy, Component } from '@angular/core';
import { HistoriqueListe } from './historique-liste';

@Component({
  selector: 'app-historique-page',
  imports: [HistoriqueListe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-entete"><div><h1>Historique des paramètres</h1>
      <p>Toutes les créations, modifications et restaurations, de la plus récente à la plus ancienne.</p></div></div>
    <div class="carte"><app-historique-liste /></div>`,
})
export class HistoriquePage {}
