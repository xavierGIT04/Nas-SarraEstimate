/** Détail d'un résultat de méthode, tel que conservé en base (voir ServiceEstimation.enregistrer). */
export interface DetailMethode {
  poidsParametre: number | null;
  partFusion: number | null;
  avertissements: string[];
  calcul: unknown;
  /** Renseigné seulement si le contenu n'est pas du JSON exploitable. */
  brut: string | null;
}

/** Tolère un objet, une chaîne JSON, une chaîne doublement encodée, ou n'importe quoi (jamais d'exception). */
export function lireDetail(detail: unknown): DetailMethode {
  let v: unknown = detail;
  for (let i = 0; i < 2 && typeof v === 'string'; i++) {
    try { v = JSON.parse(v); } catch { break; }
  }
  if (typeof v === 'string') return vide(v);
  if (v === null || typeof v !== 'object' || Array.isArray(v)) {
    return { ...vide(null), calcul: v ?? null };
  }
  const o = v as Record<string, unknown>;
  const nombre = (x: unknown) => (typeof x === 'number' ? x : null);
  return {
    poidsParametre: nombre(o['poidsParametre']),
    partFusion: nombre(o['partFusion']),
    avertissements: Array.isArray(o['avertissements']) ? o['avertissements'].map(String) : [],
    calcul: 'calcul' in o ? o['calcul'] : o,
    brut: null,
  };
}

function vide(brut: string | null): DetailMethode {
  return { poidsParametre: null, partFusion: null, avertissements: [], calcul: null, brut };
}
