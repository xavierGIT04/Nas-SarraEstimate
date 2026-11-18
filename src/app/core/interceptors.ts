import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ErreurApi } from './erreur-api';
import { IdentiteService } from './identite.service';
import { ProblemeApi } from './models';

/** Identifiant d'URL du type de paramètre, pour chaque nom d'entité renvoyé par ParametreManquantException. */
const TYPE_PARAMETRE_PAR_ENTITE: Record<string, string> = {
  ParametreGlobal: 'parametres-globaux',
  PonderationMethode: 'ponderations-methodes',
};

/** Ajoute l'en-tête X-Utilisateur (identité de l'agent, non authentifiée côté backend pour l'instant). */
export const identiteInterceptor: HttpInterceptorFn = (req, next) => {
  const nom = inject(IdentiteService).nom();
  return next(nom && req.url.startsWith('/api') ? req.clone({ setHeaders: { 'X-Utilisateur': nom } }) : req);
};

export const erreurInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((e: unknown) => throwError(() => (e instanceof HttpErrorResponse ? traduire(e) : e))),
  );

function traduire(e: HttpErrorResponse): ErreurApi {
  const corps: ProblemeApi = e.error && typeof e.error === 'object' ? (e.error as ProblemeApi) : {};
  const detail = corps.detail?.trim() || null;

  switch (e.status) {
    case 0:
      return new ErreurApi(0, 'Impossible de joindre le serveur d’estimation.',
        'Vérifiez que le microservice est démarré et que le proxy de développement pointe vers le bon port.');
    case 400:
      return new ErreurApi(400, detail ?? 'La demande est invalide.', 'Corrigez la saisie puis réessayez.');
    case 404:
      return new ErreurApi(404, detail ?? 'Élément introuvable.', 'Il a peut-être été supprimé ou n’existe pas encore.');
    case 409:
      return new ErreurApi(409, detail ?? 'Conflit avec une modification concurrente.',
        'Rechargez la page pour récupérer la dernière version, puis recommencez.');
    case 422:
      return traduire422(corps, detail);
    case 500:
      return new ErreurApi(500, 'Erreur interne du serveur d’estimation.',
        'Cause fréquente : un paramétrage incohérent (ex. plancher supérieur au plafond, valeur hors de 0 à 1). ' +
        'Vérifiez les paramètres globaux ; le détail figure dans les journaux du serveur.');
    case 401:
    case 403:
      return new ErreurApi(e.status, 'Accès refusé.', 'Vous n’avez pas le droit d’effectuer cette action.');
    default:
      return new ErreurApi(e.status, detail ?? `Erreur inattendue (HTTP ${e.status}).`);
  }
}

function traduire422(corps: ProblemeApi, detail: string | null): ErreurApi {
  if (corps.typeParametre && corps.cle) {
    const type = TYPE_PARAMETRE_PAR_ENTITE[corps.typeParametre];
    if (corps.typeParametre === 'PonderationMethode') {
      return new ErreurApi(422, `Aucune méthode d’estimation n’est activée pour la nature de bien « ${corps.cle} ».`,
        'Créez au moins une pondération active, avec un poids strictement positif, pour cette nature de bien.',
        [], { libelle: 'Ouvrir les pondérations', route: ['/parametrage'], queryParams: { type } });
    }
    return new ErreurApi(422, `Paramètre manquant : « ${corps.cle} ».`,
      'Renseignez-le dans Paramétrage → Paramètres globaux (clé identique, valeur numérique), puis relancez l’estimation.',
      [], type
        ? { libelle: 'Saisir ce paramètre', route: ['/parametrage'], queryParams: { type, creer: corps.cle } }
        : null);
  }
  if (corps.raisons?.length) {
    return new ErreurApi(422, 'Aucune méthode n’a pu produire d’estimation pour ce bien.',
      'Complétez les données du bien, saisissez des annonces de marché ou vérifiez le paramétrage.', corps.raisons);
  }
  return new ErreurApi(422, detail ?? 'La demande ne peut pas être traitée en l’état.');
}
