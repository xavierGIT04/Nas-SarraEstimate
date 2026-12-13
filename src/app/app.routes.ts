import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'biens' },
  { path: 'biens', title: 'Biens estimés', loadComponent: () => import('./features/biens/biens-liste-page').then(m => m.BiensListePage) },
  { path: 'biens/nouveau', title: 'Nouveau bien', loadComponent: () => import('./features/biens/bien-form-page').then(m => m.BienFormPage) },
  { path: 'biens/:id/modifier', title: 'Modifier le bien', loadComponent: () => import('./features/biens/bien-form-page').then(m => m.BienFormPage) },
  { path: 'biens/:id', title: 'Bien', loadComponent: () => import('./features/biens/bien-detail-page').then(m => m.BienDetailPage) },
  { path: 'estimations/:id', title: 'Estimation', loadComponent: () => import('./features/estimations/estimation-page').then(m => m.EstimationPage) },
  { path: 'annonces', title: 'Annonces de marché', loadComponent: () => import('./features/annonces/annonces-page').then(m => m.AnnoncesPage) },
  { path: 'ventes', title: 'Ventes du marché', loadComponent: () => import('./features/ventes/ventes-page').then(m => m.VentesPage) },
  { path: 'transactions', title: 'Transactions', loadComponent: () => import('./features/transactions/transactions-page').then(m => m.TransactionsPage) },
  { path: 'apprentissage', title: 'Apprentissage continu', loadComponent: () => import('./features/apprentissage/apprentissage-page').then(m => m.ApprentissagePage) },
  { path: 'parametrage', title: 'Paramétrage', loadComponent: () => import('./features/parametrage/parametrage-page').then(m => m.ParametragePage) },
  { path: 'parametrage/historique', title: 'Historique des paramètres', loadComponent: () => import('./features/parametrage/historique-page').then(m => m.HistoriquePage) },
    { path: 'estimations/:id/dossier', title: 'Dossier client', loadComponent: () => import('./features/dossier/dossier-page').then(m => m.DossierPage) },
  { path: '**', redirectTo: 'biens' },
];
