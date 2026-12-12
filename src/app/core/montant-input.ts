import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** Champ numérique affiché avec séparateurs de milliers ; la valeur du formulaire reste un nombre (ou null). */
@Directive({
    selector: 'input[montant]',
    host: { '(input)': 'surSaisie()', '(blur)': 'surSortie()' },
    providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MontantInput), multi: true }],
})
export class MontantInput implements ControlValueAccessor {
    private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
    private surChangement: (v: number | null) => void = () => {};
    private surToucher: () => void = () => {};

    writeValue(v: number | null): void {
        this.el.value = v == null ? '' : this.analyser(String(v).replace('.', ',')).texte;
    }
    registerOnChange(fn: (v: number | null) => void): void { this.surChangement = fn; }
    registerOnTouched(fn: () => void): void { this.surToucher = fn; }
    setDisabledState(desactive: boolean): void { this.el.disabled = desactive; }

    protected surSortie(): void { this.surToucher(); }

    protected surSaisie(): void {
        const brut = this.el.value;
        const position = this.el.selectionStart ?? brut.length;
        const significatifsAvant = brut.slice(0, position).replace(/[^\d.,]/g, '').length;
        const { texte, nombre } = this.analyser(brut);
        this.el.value = texte;
        let vus = 0, i = 0;
        while (i < texte.length && vus < significatifsAvant) { if (/[\d,]/.test(texte[i])) vus++; i++; }
        this.el.setSelectionRange(i, i);
        this.surChangement(nombre);
    }

    private analyser(brut: string): { texte: string; nombre: number | null } {
        const nettoye = brut.replace(/[^\d.,]/g, '');
        const sep = nettoye.search(/[.,]/);
        const entier = (sep === -1 ? nettoye : nettoye.slice(0, sep)).replace(/^0+(?=\d)/, '');
        const decimales = sep === -1 ? null : nettoye.slice(sep + 1).replace(/[.,]/g, '').slice(0, 2);
        const groupe = entier.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
        const texte = decimales === null ? groupe : (groupe || '0') + ',' + decimales;
        const nombre = entier === '' && decimales === null ? null : Number((entier || '0') + (decimales ? '.' + decimales : ''));
        return { texte, nombre };
    }
}