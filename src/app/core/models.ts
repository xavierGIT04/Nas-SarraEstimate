// Interfaces TypeScript alignées sur les DTO du backend (records Java).
export type NatureBien = 'TERRAIN' | 'BATI';
export type StatutEstimation = 'CALCULEE' | 'PARTIELLE' | 'ARCHIVEE';
export type MethodeEstimation = 'HEDONIQUE' | 'COMPARAISON_MARCHE' | 'CAPITALISATION';
export type TypeAnnonce = 'VENTE' | 'LOCATION';
export type PeriodiciteLoyer = 'MENSUEL' | 'NUITEE';
export type OrigineAnnonce = 'CATALOGUE_AGENCE' | 'SAISIE_AGENT';
export type TypeOperation = 'CREATION' | 'MODIFICATION' | 'DESACTIVATION' | 'RESTAURATION';
export type OrigineModification = 'AGENT' | 'APPRENTISSAGE' | 'SYSTEME';
export type GenreChamp = 'TEXTE' | 'DECIMAL' | 'BOOLEEN' | 'ENUMERATION';

// ---------- Paramétrage ----------
/** Ajout de l'étape 8 bis (ChampDescription côté backend). */
export interface ChampDescription {
  nom: string;
  genre: GenreChamp;
  immuable: boolean;
  activation: boolean;
  optionnel: boolean;
  valeurs: string[];
}
export interface TypeParametreResponse {
  type: string;
  champsModifiables: string[];
  champsImmuables: string[];
  champs: ChampDescription[];
}
export interface ParametreResponse {
  id: number;
  type: string;
  version: number;
  valeurs: Record<string, unknown>;
}
export interface CreationParametreRequest { valeurs: Record<string, string>; motif?: string | null }
export interface ModificationParametreRequest { version?: number | null; valeurs: Record<string, string>; motif?: string | null }
export interface RestaurationRequest { motif?: string | null }
export interface HistoriqueParametreResponse {
  id: number;
  typeParametre: string;
  idParametre: number;
  referenceParametre: string | null;
  operation: TypeOperation;
  champ: string | null;
  ancienneValeur: string | null;
  nouvelleValeur: string | null;
  origine: OrigineModification;
  modifiePar: string;
  dateModification: string;
  motif: string | null;
  restaureDepuisId: number | null;
}
export interface PageResponse<T> { contenu: T[]; page: number; taille: number; totalElements: number; totalPages: number }

// ---------- Quartiers ----------
export interface QuartierResume { id: number; code: string; libelle: string; prixBaseTerrainM2: number; prixBaseProvisoire: boolean }
export interface CreationQuartierRequest { libelle: string; prixBaseTerrainM2: number }

// ---------- Biens ----------
export interface ReferenceResume { id: number; code: string; libelle: string }
export interface EquipementRequest { typeEquipementId: number; montant?: number | null; description?: string | null }
export interface CreationBienRequest {
  nature: NatureBien;
  quartierId: number;
  adresse?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  surfaceTerrainM2: number;
  typeVoieId: number;
  topographieId: number;
  statutJuridiqueId: number;
  viabilisationIds?: number[] | null;
  equipements?: EquipementRequest[] | null;
  typeBienId?: number | null;
  standingId?: number | null;
  surfaceBatieM2?: number | null;
  anneeConstruction?: number | null;
  nombreNiveaux?: number | null;
  locatifOuCommercial?: boolean | null;
  loyerMensuelActuel?: number | null;
}
export interface EquipementResponse {
  id: number;
  typeEquipement: ReferenceResume | null;
  montant: number | null;
  montantRetenu: number;
  description: string | null;
}
export interface BienResponse {
  id: number;
  version: number;
  nature: NatureBien;
  quartier: ReferenceResume | null;
  adresse: string | null;
  latitude: number | null;
  longitude: number | null;
  surfaceTerrainM2: number;
  typeVoie: ReferenceResume | null;
  topographie: ReferenceResume | null;
  statutJuridique: ReferenceResume | null;
  viabilisations: ReferenceResume[];
  typeBien: ReferenceResume | null;
  standing: ReferenceResume | null;
  surfaceBatieM2: number | null;
  anneeConstruction: number | null;
  nombreNiveaux: number | null;
  locatifOuCommercial: boolean | null;
  loyerMensuelActuel: number | null;
  equipements: EquipementResponse[];
  dateCreation: string;
}
/** Ajout de l'étape 8 bis : GET /api/biens (liste paginée). */
export interface BienResume {
  id: number;
  nature: NatureBien;
  quartier: ReferenceResume | null;
  adresse: string | null;
  surfaceTerrainM2: number;
  dateCreation: string;
}

// ---------- Estimations ----------
export interface ResultatMethodeResponse {
  methode: MethodeEstimation;
  prixMin: number;
  prixCentral: number;
  prixMax: number;
  indiceConfiance: number | null;
  partFusion: number | null;
  /** JSON libre : objet si @JsonRawValue est honoré, sinon chaîne JSON. */
  detail: unknown;
}
export interface EstimationResponse {
  id: number;
  bienId: number;
  nature: NatureBien;
  statut: StatutEstimation;
  prixMin: number;
  prixCentral: number;
  prixMax: number;
  indiceConfiance: number | null;
  dateCreation: string;
  demandePar: string | null;
  avertissements: string[];
  methodes: ResultatMethodeResponse[];
}
export interface EstimationResumeResponse {
  id: number;
  statut: StatutEstimation;
  prixMin: number;
  prixCentral: number;
  prixMax: number;
  indiceConfiance: number | null;
  dateCreation: string;
  demandePar: string | null;
}

// ---------- Annonces de marché ----------
export interface AnnonceMarcheResponse {
  id: number;
  version: number;
  origine: OrigineAnnonce;
  source: string;
  urlSource: string | null;
  titre: string | null;
  typeAnnonce: TypeAnnonce;
  periodicite: PeriodiciteLoyer | null;
  meuble: boolean | null;
  nature: NatureBien;
  quartierId: number | null;
  quartier: string | null;
  quartierBrut: string | null;
  surfaceTerrainM2: number | null;
  surfaceBatieM2: number | null;
  montant: number;
  prixAuM2: number | null;
  dateCollecte: string;
  actif: boolean;
  saisiePar: string | null;
}
export interface CreationAnnonceMarcheRequest {
  source: string;
  urlSource?: string | null;
  titre?: string | null;
  typeAnnonce: TypeAnnonce;
  nature: NatureBien;
  typeBienId?: number | null;
  quartierId: number;
  surfaceTerrainM2?: number | null;
  nombreLots?: number | null;
  surfaceBatieM2?: number | null;
  montant: number;
  periodicite?: PeriodiciteLoyer | null;
  meuble?: boolean | null;
  datePublication?: string | null;
}
export interface ModificationAnnonceMarcheRequest {
  version?: number | null;
  montant?: number | null;
  surfaceTerrainM2?: number | null;
  surfaceBatieM2?: number | null;
  periodicite?: PeriodiciteLoyer | null;
  meuble?: boolean | null;
}
export interface ResultatSynchronisation {
  statut: 'ACTUALISEE' | 'CACHE_VALIDE' | 'ECHEC';
  annoncesLues: number;
  annoncesRetenues: number;
  annoncesDesactivees: number;
  date: string;
  message: string;
}

// ---------- Erreurs (RFC 9457, ProblemDetail) ----------
export interface ProblemeApi {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  typeParametre?: string;
  cle?: string;
  raisons?: string[];
}
