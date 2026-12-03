import { Banknote, CreditCard } from 'lucide-react';
import { IcBrilho, IcDente, IcPix } from './Icones';

/*
 * Faixa rolando sem fim (marquee) com formas de pagamento e tratamentos.
 * Técnica: a lista aparece duas vezes seguidas e a animação CSS desloca -50%;
 * no fim, a segunda cópia está exatamente onde a primeira começou, então o laço é invisível.
 * A segunda cópia é aria-hidden (o leitor de tela não lê tudo duas vezes).
 * Para ao passar o mouse e fica parada com "reduzir movimento".
 */
const ITENS = [
    { Icone: IcPix, texto: 'Pix' },
    { Icone: CreditCard, texto: 'Cartão de crédito' },
    { Icone: CreditCard, texto: 'Cartão de débito' },
    { Icone: Banknote, texto: 'Dinheiro' },
    { Icone: IcDente, texto: 'Avaliação' },
    { Icone: IcBrilho, texto: 'Clareamento' },
    { Icone: IcDente, texto: 'Restauração' },
    { Icone: IcDente, texto: 'Tratamento de canal' },
    { Icone: IcBrilho, texto: 'Limpeza' },
];

function Lista({ oculta }: { oculta?: boolean }) {
    return (
        <ul className="flex shrink-0 items-center gap-10 pr-10" aria-hidden={oculta || undefined}>
            {ITENS.map(({ Icone, texto }) => (
                <li key={texto} className="flex items-center gap-2.5 whitespace-nowrap text-[15px] font-medium text-ink-2">
                    <Icone className="size-[18px] text-brand-ink" aria-hidden="true" />
                    {texto}
                    <span className="ml-8 size-1.5 rounded-full bg-line" aria-hidden="true" />
                </li>
            ))}
        </ul>
    );
}

export function Faixa() {
    return (
        <section aria-label="Formas de pagamento e tratamentos" className="pd-marquee-wrap pd-marquee-mask overflow-hidden border-y border-line bg-surface py-5">
            <div className="pd-marquee flex w-max">
                <Lista />
                <Lista oculta />
            </div>
        </section>
    );
}
