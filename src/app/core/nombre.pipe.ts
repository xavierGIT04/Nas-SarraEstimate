import { Pipe, PipeTransform } from '@angular/core';
import { formaterNombre } from './format';

@Pipe({ name: 'nombre' })
export class NombrePipe implements PipeTransform {
    transform(valeur: number | null | undefined): string { return valeur == null ? '—' : formaterNombre(valeur); }
}