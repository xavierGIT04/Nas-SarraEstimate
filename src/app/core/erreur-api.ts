export interface LienAction {
  libelle: string;
  route: string[];
  queryParams?: Record<string, string>;
}

/** Erreur backend traduite en message exploitable par l'agent. */
export class ErreurApi extends Error {
  constructor(
    public readonly statut: number,
    message: string,
    public readonly aide: string | null = null,
    public readonly raisons: string[] = [],
    public readonly lien: LienAction | null = null,
  ) {
    super(message);
    this.name = 'ErreurApi';
  }
}

export function enErreurApi(e: unknown): ErreurApi {
  return e instanceof ErreurApi
    ? e
    : new ErreurApi(-1, 'Une erreur inattendue est survenue.', e instanceof Error ? e.message : null);
}
