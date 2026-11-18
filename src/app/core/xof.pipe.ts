import { Pipe, PipeTransform } from '@angular/core';
import { formaterXof } from './format';

@Pipe({ name: 'xof' })
export class XofPipe implements PipeTransform {
  transform(valeur: number | null | undefined): string { return formaterXof(valeur); }
}
