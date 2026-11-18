import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { enErreurApi } from './erreur-api';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snack = inject(MatSnackBar);

  info(message: string): void {
    this.snack.open(message, 'Fermer', { duration: 4000, panelClass: 'snack-info' });
  }
  erreur(e: unknown): void {
    this.snack.open(enErreurApi(e).message, 'Fermer', { duration: 8000, panelClass: 'snack-erreur' });
  }
}
