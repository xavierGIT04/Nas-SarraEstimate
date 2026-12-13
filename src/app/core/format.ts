// Présentation uniquement : aucune valeur métier ici (libellés d'affichage et formats).
const NF_XOF = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const NF_DEC = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6 });
const NF_PCT = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1 });
const ESPACES = /[\u202f\u00a0]/g;

export function formaterXof(n: number | null | undefined): string {
  return n == null || Number.isNaN(n) ? '—' : NF_XOF.format(n).replace(ESPACES, '\u00a0') + '\u00a0XOF';
}
export function formaterNombre(n: number): string {
  return NF_DEC.format(n).replace(ESPACES, '\u00a0');
}
export function formaterPourcentage(n: number | null | undefined): string {
  return n == null ? '—' : NF_PCT.format(n).replace(ESPACES, '\u00a0');
}

/** Seuils d'affichage de la jauge de confiance (couleur et mot) : purement visuels, ne pilotent aucun calcul. */
export const SEUILS_JAUGE = { moyenne: 0.4, elevee: 0.7 } as const;

const LIBELLES: Record<string, string> = {
  // types de paramètres
  'types-voie': 'Types de voie', topographies: 'Topographies', 'statuts-juridiques': 'Statuts juridiques',
  viabilisations: 'Viabilisations', 'types-bien': 'Types de bien', standings: 'Standings',
  'types-equipement': 'Types d’équipement', quartiers: 'Quartiers',
  'ponderations-methodes': 'Pondérations des méthodes', 'parametres-globaux': 'Paramètres globaux',
  // champs
  code: 'Code', libelle: 'Libellé', actif: 'Actif', active: 'Active', coefficient: 'Coefficient',
  prixBaseTerrainM2: 'Prix de base du terrain (XOF/m²)', coefficientZone: 'Coefficient de zone',
  tauxCapitalisation: 'Taux de capitalisation', prixBaseProvisoire: 'Prix de base provisoire',
  coutConstructionM2: 'Coût de construction (XOF/m²)', tauxVetusteAnnuel: 'Vétusté annuelle',
  plafondVetuste: 'Plafond de vétusté', montantReference: 'Montant de référence (XOF)',
  methode: 'Méthode', natureBien: 'Nature du bien', poids: 'Poids', cle: 'Clé', valeur: 'Valeur',
  unite: 'Unité', description: 'Description', localites: 'Localités',
  // énumérations et détails de calcul
  TERRAIN: 'Terrain nu', BATI: 'Bâti', HEDONIQUE: 'Hédonique', COMPARAISON_MARCHE: 'Comparaison de marché',
  CAPITALISATION: 'Capitalisation', VENTE: 'Vente', LOCATION: 'Location', MENSUEL: 'Mensuel', NUITEE: 'À la nuitée',
  CATALOGUE_AGENCE: 'Catalogue agence', SAISIE_AGENT: 'Saisie agent',
  titre: 'Titre', montant: 'Montant', montantAnnonce: 'Montant annoncé', surfaceTerrainM2: 'Superficie de la parcelle (m²)',
  surfaceBatieM2: 'Surface habitable (bâtie) (m²)', prixM2: 'Prix au m²', dateCollecte: 'Collectée le', urlSource: 'Lien',
  source: 'Source', origine: 'Origine', periodicite: 'Périodicité', meuble: 'Meublé',
  loyerMensuelNormalise: 'Loyer mensuel normalisé', loyerMensuelCentral: 'Loyer mensuel central',
  loyerMensuelBas: 'Loyer mensuel bas', loyerMensuelHaut: 'Loyer mensuel haut',
  convertiDepuisNuitee: 'Converti depuis la nuitée', ajusteMeuble: 'Ajusté (meublé)',
  coefficientVariation: 'Dispersion (coef. de variation)', indiceConfiance: 'Indice de confiance',
  valeurTotale: 'Valeur totale', valeurTerrain: 'Valeur du terrain', totalEquipements: 'Total des équipements',
  valeurCapitalisee: 'Valeur capitalisée', poidsParametre: 'Poids paramétré', partFusion: 'Part dans la fusion',
    // niveaux de paramètres (étape 8 ter) et origine « système » de l'historique
  niveau: 'Niveau', COURANT: 'Courant', AVANCE: 'Avancé', SYSTEME: 'Système',
  // statuts de transaction (étape 9a)
  EN_COURS: 'En cours', CONCLUE: 'Conclue', VALIDEE: 'Validée', ANNULEE: 'Annulée',
  // limites du recalibrage (étape 9)
  VARIATION_MAX: 'Variation maximale par cycle atteinte', BORNE_MIN: 'Borne minimale atteinte',
  BORNE_MAX: 'Borne maximale atteinte',
  villes: 'Villes', ville: 'Ville',

    // dossier client
  FORCE: 'Force', FAIBLESSE: 'Faiblesse', BROUILLON: 'Brouillon', EMIS: 'Émis',
  ATTRACTIF: 'Prix attractif', COHERENT: 'Prix cohérent', SUPERIEUR: 'Prix supérieur à l’estimation',

  mandant: 'Mandant', prixDemande: 'Prix demandé', recommandation: 'Recommandation',
  descriptionEnvironnement: 'Environnement du bien', ajustements: 'Forces et faiblesses',

  'criteres-qualitatifs': 'Critères qualitatifs',
  categorie: 'Catégorie', typeCritere: 'Type', groupeExclusion: 'Groupe d’exclusion',
  justification: 'Justification', batiUniquement: 'Bâti uniquement',
  EMPLACEMENT: 'Emplacement', COMMODITES: 'Commodités', CADRE_VIE: 'Cadre de vie', SECURITE: 'Sécurité',
  PARCELLE: 'Parcelle', ETAT: 'État (bâti)',
  criteres: 'Critères retenus', sommeCriteres: 'Somme des critères', facteurQualitatif: 'Facteur qualitatif',
  prixM2CentralQualifie: 'Prix au m² après ajustement qualitatif', commentaire: 'Commentaire',

  'ventes-marche': 'Ventes du marché',
  DECLARE: 'Prix déclaré (acte)', CONSTATE: 'Prix constaté',
  ACTE_NOTARIE: 'Acte notarié', NOTAIRE_PARTENAIRE: 'Notaire partenaire', AGENT_TERRAIN: 'Agent de terrain',
  PARTENAIRE_AGENCE: 'Partenaire de l’agence', AUTRE: 'Autre',
  NON_VERIFIEE: 'Non vérifiée', RECOUPEE: 'Recoupée (2 sources)', DOCUMENTEE: 'Documentée (pièce vue)',
  typePrix: 'Type de prix', typeSource: 'Source', verification: 'Vérification', dateVente: 'Date de vente',
  libelleSource: 'Libellé de la source', ventesMarche: 'Ventes du marché retenues',
  prixM2Redresse: 'Prix au m² retenu', nombreAnnonces: 'Annonces retenues', nombreVentesMarche: 'Ventes du marché retenues',
  nombreVentesAgence: 'Ventes de l’agence', redressementPrixDeclares: 'Redressement des prix déclarés',
};

export function libelle(nom: string): string {
  const connu = LIBELLES[nom];
  if (connu) return connu;
  const mots = nom.replace(/[-_]+/g, ' ').replace(/([a-zà-ÿ0-9])([A-Z])/g, '$1 $2').trim().toLowerCase();
  return mots.charAt(0).toUpperCase() + mots.slice(1);
}

export function libelleMethode(m: string): string { return libelle(m); }

export function aujourdhuiIso(): string { return versIso(new Date()); }
export function versIso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
