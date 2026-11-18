import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import {
  AnnonceMarcheResponse, BienResponse, BienResume, CreationAnnonceMarcheRequest, CreationBienRequest,
  CreationParametreRequest, CreationQuartierRequest, EstimationResponse, EstimationResumeResponse,
  HistoriqueParametreResponse, ModificationAnnonceMarcheRequest, ModificationParametreRequest, PageResponse,
  ParametreResponse, QuartierResume, ResultatSynchronisation, TypeParametreResponse,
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

  rechercherQuartiers(recherche: string): Observable<QuartierResume[]> {
    return this.http.get<QuartierResume[]>('/api/quartiers', { params: new HttpParams().set('recherche', recherche) });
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
