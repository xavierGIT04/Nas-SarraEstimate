// Interfaces TypeScript alignées sur les DTO du backend (records Java).
export type NatureBien = 'TERRAIN' | 'BATI';
export type StatutEstimation = 'CALCULEE' | 'PARTIELLE' | 'ARCHIVEE';
export type MethodeEstimation = 'HEDONIQUE' | 'COMPARAISON_MARCHE' | 'CAPITALISATION';
export type TypeAnnonce = 'VENTE' | 'LOCATION';
export type PeriodiciteLoyer = 'MENSUEL' | 'NUITEE';
export type OrigineAnnonce = 'CATALOGUE_AGENCE' | 'SAISIE_AGENT';
export type TypeOperation = 'CREATION' | 'MODIFICATION' | 'DESACTIVATION' | 'RESTAURATION';
export type OrigineModification = 'AGENT' | 'APPRENTISSAGE' | 'SYSTEME';
export type GenreChamp = 'TEXTE' | 'DECIMAL' | 'BOOLEEN' | 'ENUMERATION' | 'REFERENCE';
/** Étape 9a : cycle de vie d'une transaction. */
export type StatutTransaction = 'EN_COURS' | 'CONCLUE' | 'VALIDEE' | 'ANNULEE';

// ---------- Paramétrage ----------
/** Ajout de l'étape 8 bis (ChampDescription côté backend). */
export interface ChampDescription {
    nom: string;
    genre: GenreChamp;
    immuable: boolean;
    activation: boolean;
    optionnel: boolean;
    valeurs: string[];
    /** Type de paramètre cible d'un champ REFERENCE (ex. « villes »). */
    typeReference?: string | null;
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
export interface QuartierResume { id: number; code: string; libelle: string; prixBaseTerrainM2: number; prixBaseProvisoire: boolean; villeId: number; ville: string }
export interface CreationQuartierRequest { villeId: number; libelle: string; prixBaseTerrainM2: number }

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
    criteres?: CritereBienRequest[] | null;
    typeBienId?: number | null;
    standingId?: number | null;
    surfaceBatieM2?: number | null;
    anneeConstruction?: number | null;
    nombreNiveaux?: number | null;
    locatifOuCommercial?: boolean | null;
    loyerMensuelActuel?: number | null;
    nombreLotsLocatifs?: number | null;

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
    ville: ReferenceResume | null;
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
    nombreLotsLocatifs: number | null;
    equipements: EquipementResponse[];
    dateCreation: string;
    criteres: CritereBienResponse[];
}
/** Ajout de l'étape 8 bis : GET /api/biens (liste paginée). */
export interface BienResume {
    id: number;
    nature: NatureBien;
    quartier: ReferenceResume | null;
    ville: ReferenceResume | null;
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

// ---------- Transactions (étape 9a) ----------
export interface CreationTransactionRequest {
    bienId: number;
    estimationId?: number | null;
    prixVenteEffectif: number;
    loyerMensuelConstate?: number | null;
    /** Format AAAA-MM-JJ. */
    dateTransaction: string;
}
export interface ModificationTransactionRequest {
    version?: number | null;
    prixVenteEffectif?: number | null;
    loyerMensuelConstate?: number | null;
    dateTransaction?: string | null;
}
export interface TransactionResponse {
    id: number;
    version: number;
    bienId: number;
    nature: NatureBien;
    quartier: ReferenceResume | null;
    estimationId: number | null;
    prixCentralEstime: number | null;
    prixVenteEffectif: number;
    /** (prix réel − prix central estimé) ÷ prix central estimé ; nul sans estimation préalable. */
    ecartRelatif: number | null;
    loyerMensuelConstate: number | null;
    dateTransaction: string;
    statut: StatutTransaction;
    validePar: string | null;
    dateValidation: string | null;
    integreApprentissage: boolean;
    /** Consommée par le recalibrage du coût de construction (étape 9c-coût). */
    integreCout: boolean;
}

// ---------- Apprentissage (étapes 9b et 9c-taux) ----------
export type LimiteRecalibrage = 'VARIATION_MAX' | 'BORNE_MIN' | 'BORNE_MAX';
export interface QuartierRecalibre {
    quartierId: number;
    code: string;
    libelle: string;
    ancienCoefficient: number;
    nouveauCoefficient: number;
    ratioMedian: number;
    transactionsUtilisees: number;
    limite: LimiteRecalibrage | null;
}
export interface QuartierRendement {
    quartierId: number;
    code: string;
    libelle: string;
    ancienTaux: number;
    ancienTauxParDefaut: boolean;
    nouveauTaux: number;
    tauxObserveMedian: number;
    transactionsUtilisees: number;
    limite: LimiteRecalibrage | null;
}
/** Étape 9c-coût : coûts en XOF par m² bâti ; ratioMedian = coût observé ÷ coût actuel du standing. */
export interface StandingRecalibre {
    standingId: number;
    code: string;
    libelle: string;
    ancienCout: number;
    nouveauCout: number;
    coutObserveMedian: number;
    ratioMedian: number;
    transactionsUtilisees: number;
    limite: LimiteRecalibrage | null;
}
export interface StandingEnAttente {
    standingId: number;
    code: string;
    libelle: string;
    transactionsDisponibles: number;
    minimumRequis: number;
}
export interface QuartierEnAttente {
    quartierId: number;
    code: string;
    libelle: string;
    transactionsDisponibles: number;
    minimumRequis: number;
}
export interface TransactionEcartee {
    transactionId: number;
    bienId: number;
    raison: string;
}
export interface RecalibrageResponse {
    simulation: boolean;
    date: string;
    transactionsExaminees: number;
    transactionsIntegrees: number;
    transactionsCoutIntegrees: number;
    transactionsCoutEnAttenteCalibrage: number;
    quartiers: QuartierRecalibre[];
    rendements: QuartierRendement[];
    standings: StandingRecalibre[];
    quartiersEnAttente: QuartierEnAttente[];
    standingsEnAttente: StandingEnAttente[];
    transactionsEcartees: TransactionEcartee[];
    ventesMarcheIntegrees: number;
    ventesMarcheEnAttente: number;
    ventesMarcheEcartees: VenteEcartee[];
}
export interface VenteEcartee { venteId: number; raison: string }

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


// ---------- Dossier client ----------
export type TypeAjustement = 'FORCE' | 'FAIBLESSE';
export type StatutDossier = 'BROUILLON' | 'EMIS' | 'REMPLACE';
export type Positionnement = 'ATTRACTIF' | 'COHERENT' | 'SUPERIEUR';

export interface AjustementRequest { type: TypeAjustement; libelle: string; commentaire?: string | null; impactPourcent?: number | null }
export interface SaisieDossierRequest {
    version?: number | null;
    mandant?: string | null;
    prixDemande?: number | null;
    recommandation?: string | null;
    ajustements?: AjustementRequest[] | null;
}
export interface DossierIdentification {
    bienId: number; nature: NatureBien; quartier: string; ville: string | null; adresse: string | null;
    typeBien: string | null; standing: string | null; surfaceTerrainM2: number; surfaceBatieM2: number | null;
    anneeConstruction: number | null; nombreNiveaux: number | null; nombreLotsLocatifs: number | null;
    mandant: string | null; equipements: string[];
}
export interface DossierResultat {
    prixMin: number; prixCentral: number; prixMax: number; indiceConfiance: number | null; statutEstimation: StatutEstimation;
}
export interface DossierMethode {
    methode: MethodeEstimation; titre: string; explication: string;
    prixMin: number; prixCentral: number; prixMax: number;
    indiceConfiance: number | null; partFusion: number | null;
    /** JSON libre : objet si @JsonRawValue est honoré, sinon chaîne JSON. */
    detail: unknown;
}
export interface DossierStrategie {
    prixDemande: number | null; ecartPrixDemande: number | null; positionnement: Positionnement | null;
    prixPlancher: number; prixCible: number; prixPlafond: number;
    affichageMin: number; affichageMax: number; recommandation: string | null;
}
export interface DossierAjustement { libelle: string; commentaire: string | null; impactPourcent: number | null }
export interface DossierEstimationResponse {
    estimationId: number;
    version: number | null;
    reference: string | null;
    statut: StatutDossier;
    dateEtablissement: string;
    dateValidite: string;
    identification: DossierIdentification;
    contexteSecteur: string | null;
    resultat: DossierResultat;
    methodes: DossierMethode[];
    lectureEcart: string | null;
    pointsAttention: string[];
    avertissementsInternes: string[];
    strategie: DossierStrategie;
    forces: DossierAjustement[];
    faiblesses: DossierAjustement[];
    piecesAFournir: string[];
    conditions: string;
    criteres: CriteresRetenus | null;
}

export type StatutMethode = 'APPLIQUEE' | 'NON_APPLICABLE' | 'DONNEES_INSUFFISANTES' | 'DESACTIVEE' | 'SANS_ESTIMATEUR' | 'NON_PRECISE';
export interface DossierMethodeStatut { methode: MethodeEstimation; titre: string; statut: StatutMethode; motif: string }
export interface DossierSynthese {
    appliquees: number; applicables: number; total: number; moinsDeTroisMethodes: boolean;
    message: string; methodes: DossierMethodeStatut[];
}
export interface SaisieDossierRequest {
    version?: number | null;
    mandant?: string | null;
    prixDemande?: number | null;
    recommandation?: string | null;
    ajustements?: AjustementRequest[] | null;
    descriptionEnvironnement?: string | null;
}
export interface DossierMethode {
    methode: MethodeEstimation; titre: string; explication: string;
    donneesUtilisees: string[]; etapes: string[]; limites: string;
    prixMin: number; prixCentral: number; prixMax: number;
    indiceConfiance: number | null; partFusion: number | null;
    /** JSON libre : objet si @JsonRawValue est honoré, sinon chaîne JSON. */
    detail: unknown;
}
export interface DossierEstimationResponse {
    estimationId: number;
    version: number | null;
    reference: string | null;
    statut: StatutDossier;
    revision: number;
    dateEtablissement: string;
    dateValidite: string;
    identification: DossierIdentification;
    contexteSecteur: string | null;
    descriptionEnvironnement: string | null;
    environnementRetenu: string | null;
    resultat: DossierResultat;
    syntheseMethodes: DossierSynthese;
    methodes: DossierMethode[];
    lectureEcart: string | null;
    pointsAttention: string[];
    avertissementsInternes: string[];
    strategie: DossierStrategie;
    forces: DossierAjustement[];
    faiblesses: DossierAjustement[];
    piecesAFournir: string[];
    conditions: string;
    remplacement: { nouvelleEstimationId: number; motif: string; par: string; date: string } | null;
}
export interface CorrectionDossierRequest extends SaisieDossierRequest { motif: string }
export interface RevisionDossier {
    numero: number; champ: string; ancienneValeur: string | null; nouvelleValeur: string | null;
    motif: string; modifiePar: string; date: string;
}

export interface ModificationBienRequest { version?: number | null; motif: string; bien: CreationBienRequest }
export interface ModificationBienResponse { bien: BienResponse; revision: number; estimationsAvecDossierEmis: number[] }
export type RevisionBien = RevisionDossier;
export interface RemplacementDossierRequest { nouvelleEstimationId: number; motif: string }

export interface CritereBienRequest { critereId: number; commentaire?: string | null }
export interface CritereBienResponse {
    id: number; critere: ReferenceResume | null; type: TypeAjustement;
    coefficient: number; justification: string; commentaire: string | null;
}
export interface CritereRetenu { libelle: string; type: TypeAjustement; coefficient: number; justification: string; commentaire: string | null }
export interface CriteresRetenus { facteur: number | null; lignes: CritereRetenu[] }

// ---------- Ventes du marché (lot E) ----------
export type TypePrixVente = 'DECLARE' | 'CONSTATE';
export type TypeSourceVente = 'ACTE_NOTARIE' | 'NOTAIRE_PARTENAIRE' | 'AGENT_TERRAIN' | 'PARTENAIRE_AGENCE' | 'AUTRE';
export type NiveauVerification = 'NON_VERIFIEE' | 'RECOUPEE' | 'DOCUMENTEE';
export interface VenteMarcheResponse {
    id: number; version: number; quartierId: number; quartier: string; ville: string | null;
    nature: NatureBien; surfaceTerrainM2: number; surfaceBatieM2: number | null;
    prix: number; prixAuM2: number | null; typePrix: TypePrixVente; dateVente: string;
    typeSource: TypeSourceVente; libelleSource: string | null; verification: NiveauVerification;
    commentaire: string | null; saisiePar: string | null; actif: boolean;
    typeVoie: ReferenceResume | null; topographie: ReferenceResume | null; statutJuridique: ReferenceResume | null;
    integreApprentissage: boolean; avertissement: string | null;
}
export interface CreationVenteMarcheRequest {
    quartierId: number; nature: NatureBien; surfaceTerrainM2: number; surfaceBatieM2?: number | null;
    prix: number; typePrix: TypePrixVente; dateVente: string; typeSource: TypeSourceVente;
    libelleSource?: string | null; verification: NiveauVerification; commentaire?: string | null;
    typeVoieId?: number | null; topographieId?: number | null; statutJuridiqueId?: number | null;
}
export interface ModificationVenteMarcheRequest {
    version?: number | null; motif: string;
    surfaceTerrainM2?: number | null; surfaceBatieM2?: number | null; prix?: number | null;
    typePrix?: TypePrixVente | null; dateVente?: string | null; typeSource?: TypeSourceVente | null;
    libelleSource?: string | null; verification?: NiveauVerification | null; commentaire?: string | null;
    typeVoieId?: number | null; topographieId?: number | null; statutJuridiqueId?: number | null;
}