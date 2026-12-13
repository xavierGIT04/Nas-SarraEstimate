import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import {
    AnnonceMarcheResponse, BienResponse, BienResume,
    CorrectionDossierRequest, CreationAnnonceMarcheRequest, CreationBienRequest,
    CreationParametreRequest, CreationQuartierRequest, CreationTransactionRequest, CreationVenteMarcheRequest,
    DossierEstimationResponse, EstimationResponse,
    EstimationResumeResponse, HistoriqueParametreResponse, ModificationAnnonceMarcheRequest,
    ModificationBienRequest, ModificationBienResponse,
    ModificationParametreRequest, ModificationTransactionRequest,
    ModificationVenteMarcheRequest, PageResponse, ParametreResponse,
    QuartierResume, RecalibrageResponse,
    RemplacementDossierRequest, ResultatSynchronisation, RevisionBien, RevisionDossier,
    SaisieDossierRequest, StatutTransaction, TransactionResponse,
    TypeParametreResponse, VenteMarcheResponse,
} from './models';

@Injectable({ providedIn: 'root' })
export class ParametrageService {
  private readonly http = inject(HttpClient);
  private types$?: Observable<TypeParametreResponse[]>;

  /** Définitions des types (mises en cache pour la session). */
  types(): Observable<TypeParametreResponse[]> {
    return (this.types$ ??= this.http.get<TypeParametreResponse[]>('/api/parametres').pipe(shareReplay(1)));
  }
  lister(type: string, actifsSeulement = false): Observable<ParametreResponse[]> {
    return this.http.get<ParametreResponse[]>(`/api/parametres/${type}`,
      { params: new HttpParams().set('actifsSeulement', actifsSeulement) });
  }
  creer(type: string, req: CreationParametreRequest): Observable<ParametreResponse> {
    return this.http.post<ParametreResponse>(`/api/parametres/${type}`, req);
  }
  modifier(type: string, id: number, req: ModificationParametreRequest): Observable<ParametreResponse> {
    return this.http.patch<ParametreResponse>(`/api/parametres/${type}/${id}`, req);
  }
  historique(type: string, id: number, page: number, taille: number): Observable<PageResponse<HistoriqueParametreResponse>> {
    return this.http.get<PageResponse<HistoriqueParametreResponse>>(`/api/parametres/${type}/${id}/historique`,
      { params: new HttpParams().set('page', page).set('taille', taille) });
  }
  historiqueGlobal(page: number, taille: number): Observable<PageResponse<HistoriqueParametreResponse>> {
    return this.http.get<PageResponse<HistoriqueParametreResponse>>('/api/parametres/historique',
      { params: new HttpParams().set('page', page).set('taille', taille) });
  }
  restaurer(historiqueId: number, motif: string | null): Observable<ParametreResponse> {
    return this.http.post<ParametreResponse>(`/api/parametres/historique/${historiqueId}/restauration`, { motif });
  }
}

@Injectable({ providedIn: 'root' })
export class BienService {
  private readonly http = inject(HttpClient);

  rechercherQuartiers(recherche: string, villeId?: number | null): Observable<QuartierResume[]> {
        let params = new HttpParams().set('recherche', recherche);
        if (villeId != null) params = params.set('villeId', villeId);
        return this.http.get<QuartierResume[]>('/api/quartiers', { params });
  }
  creerQuartier(req: CreationQuartierRequest): Observable<ParametreResponse> {
    return this.http.post<ParametreResponse>('/api/quartiers', req);
  }
  lister(page: number, taille: number): Observable<PageResponse<BienResume>> {
    return this.http.get<PageResponse<BienResume>>('/api/biens',
      { params: new HttpParams().set('page', page).set('taille', taille) });
  }
  creer(req: CreationBienRequest): Observable<BienResponse> {
    return this.http.post<BienResponse>('/api/biens', req);
  }
  obtenir(id: number): Observable<BienResponse> {
    return this.http.get<BienResponse>(`/api/biens/${id}`);
  }
  estimer(bienId: number): Observable<EstimationResponse> {
    return this.http.post<EstimationResponse>(`/api/biens/${bienId}/estimations`, null);
  }
  historiqueEstimations(bienId: number): Observable<EstimationResumeResponse[]> {
    return this.http.get<EstimationResumeResponse[]>(`/api/biens/${bienId}/estimations`);
  }
  estimation(id: number): Observable<EstimationResponse> {
    return this.http.get<EstimationResponse>(`/api/estimations/${id}`);
  }

   modifier(id: number, req: ModificationBienRequest): Observable<ModificationBienResponse> {
        return this.http.put<ModificationBienResponse>(`/api/biens/${id}`, req);
    }
    revisions(id: number): Observable<RevisionBien[]> {
        return this.http.get<RevisionBien[]>(`/api/biens/${id}/revisions`);
    }
}

@Injectable({ providedIn: 'root' })
export class AnnonceService {
  private readonly http = inject(HttpClient);

  lister(quartierId: number | null, actifsSeulement: boolean): Observable<AnnonceMarcheResponse[]> {
    let params = new HttpParams().set('actifsSeulement', actifsSeulement);
    if (quartierId != null) params = params.set('quartierId', quartierId);
    return this.http.get<AnnonceMarcheResponse[]>('/api/annonces-marche', { params });
  }
  creer(req: CreationAnnonceMarcheRequest): Observable<AnnonceMarcheResponse> {
    return this.http.post<AnnonceMarcheResponse>('/api/annonces-marche', req);
  }
  modifier(id: number, req: ModificationAnnonceMarcheRequest): Observable<AnnonceMarcheResponse> {
    return this.http.patch<AnnonceMarcheResponse>(`/api/annonces-marche/${id}`, req);
  }
  desactiver(id: number): Observable<AnnonceMarcheResponse> {
    return this.http.post<AnnonceMarcheResponse>(`/api/annonces-marche/${id}/desactivation`, null);
  }
  synchroniser(): Observable<ResultatSynchronisation> {
    return this.http.post<ResultatSynchronisation>('/api/annonces-marche/catalogue/synchronisation', null);
  }
}

/** Étape 9a : transactions réelles (vérité terrain de l'apprentissage). */
@Injectable({ providedIn: 'root' })
export class TransactionService {
  private readonly http = inject(HttpClient);

  lister(statut: StatutTransaction | null, page: number, taille: number): Observable<PageResponse<TransactionResponse>> {
    let params = new HttpParams().set('page', page).set('taille', taille);
    if (statut) params = params.set('statut', statut);
    return this.http.get<PageResponse<TransactionResponse>>('/api/transactions', { params });
  }
  obtenir(id: number): Observable<TransactionResponse> {
    return this.http.get<TransactionResponse>(`/api/transactions/${id}`);
  }
  creer(req: CreationTransactionRequest): Observable<TransactionResponse> {
    return this.http.post<TransactionResponse>('/api/transactions', req);
  }
  modifier(id: number, req: ModificationTransactionRequest): Observable<TransactionResponse> {
    return this.http.patch<TransactionResponse>(`/api/transactions/${id}`, req);
  }
  conclure(id: number): Observable<TransactionResponse> {
    return this.http.post<TransactionResponse>(`/api/transactions/${id}/conclusion`, null);
  }
  valider(id: number): Observable<TransactionResponse> {
    return this.http.post<TransactionResponse>(`/api/transactions/${id}/validation`, null);
  }
  annuler(id: number): Observable<TransactionResponse> {
    return this.http.post<TransactionResponse>(`/api/transactions/${id}/annulation`, null);
  }
}

/** Étapes 9b et 9c-taux : recalibrage manuel (« simulation » = bilan sans rien écrire). */
@Injectable({ providedIn: 'root' })
export class ApprentissageService {
  private readonly http = inject(HttpClient);

  recalibrer(simulation: boolean): Observable<RecalibrageResponse> {
    return this.http.post<RecalibrageResponse>('/api/apprentissage/recalibrage', null,
      { params: new HttpParams().set('simulation', simulation) });
  }
}


/** Dossier remis au client pour une estimation : contenu, saisie éditoriale, émission. */
@Injectable({ providedIn: 'root' })
export class DossierService {
    private readonly http = inject(HttpClient);

    obtenir(estimationId: number): Observable<DossierEstimationResponse> {
        return this.http.get<DossierEstimationResponse>(`/api/estimations/${estimationId}/dossier`);
    }
    saisir(estimationId: number, req: SaisieDossierRequest): Observable<DossierEstimationResponse> {
        return this.http.put<DossierEstimationResponse>(`/api/estimations/${estimationId}/dossier`, req);
    }
    emettre(estimationId: number): Observable<DossierEstimationResponse> {
        return this.http.post<DossierEstimationResponse>(`/api/estimations/${estimationId}/dossier/emission`, null);
    }
    /** Document Word du dossier (brouillon ou émis), généré côté serveur. */
    telecharger(estimationId: number): Observable<Blob> {
        return this.http.get(`/api/estimations/${estimationId}/dossier/document`, { responseType: 'blob' });
    }

    corriger(estimationId: number, req: CorrectionDossierRequest): Observable<DossierEstimationResponse> {
        return this.http.put<DossierEstimationResponse>(`/api/estimations/${estimationId}/dossier/correction`, req);
    }
    revisions(estimationId: number): Observable<RevisionDossier[]> {
        return this.http.get<RevisionDossier[]>(`/api/estimations/${estimationId}/dossier/revisions`);
    }

    remplacer(estimationId: number, req: RemplacementDossierRequest): Observable<DossierEstimationResponse> {
        return this.http.post<DossierEstimationResponse>(`/api/estimations/${estimationId}/dossier/remplacement`, req);
    }

}

/** Lot E : ventes observées sur le marché. */
@Injectable({ providedIn: 'root' })
export class VenteMarcheService {
    private readonly http = inject(HttpClient);

    lister(quartierId: number | null, actifsSeulement: boolean): Observable<VenteMarcheResponse[]> {
        let params = new HttpParams().set('actifsSeulement', actifsSeulement);
        if (quartierId != null) params = params.set('quartierId', quartierId);
        return this.http.get<VenteMarcheResponse[]>('/api/ventes-marche', { params });
    }
    creer(req: CreationVenteMarcheRequest): Observable<VenteMarcheResponse> {
        return this.http.post<VenteMarcheResponse>('/api/ventes-marche', req);
    }
    modifier(id: number, req: ModificationVenteMarcheRequest): Observable<VenteMarcheResponse> {
        return this.http.patch<VenteMarcheResponse>(`/api/ventes-marche/${id}`, req);
    }
    desactiver(id: number): Observable<VenteMarcheResponse> {
        return this.http.post<VenteMarcheResponse>(`/api/ventes-marche/${id}/desactivation`, null);
    }
}