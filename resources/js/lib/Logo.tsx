// Logo da Prodente (símbolo + nome), em SVG, copiado do protótipo.

export function Simbolo({ className = 'size-10' }: { className?: string }) {
    return (
        <svg viewBox="-9 -11 67 67" className={className} aria-hidden="true">
            <g transform="rotate(45 24.5 22.5)" fill="currentColor" stroke="currentColor" strokeWidth=".5" strokeLinejoin="round">
                <path d="M0 0H43V34H16V21H23V27H36V8H0Z" />
                <path d="M49 45H6V11H33V24H26V18H13V37H49Z" />
            </g>
        </svg>
    );
}

export function NomeProdente({ className = 'h-[14.4px] w-[112px]' }: { className?: string }) {
    return (
        <svg viewBox="-.3 -.3 176.6 22.6" className={className} role="img" aria-label="Prodente">
            <g fill="currentColor" stroke="currentColor" strokeWidth=".45" strokeLinejoin="round">
                <path d="M0 0H31V12H14V8.2H24.5V3.2H6V22H0Z" />
                <path d="M32 12H49V18.2H43.4L49.5 22H45L39.2 18.2H36.6V22H32ZM36.6 14.4V15.8H45V14.4Z" fillRule="evenodd" />
                <path d="M52 12H71V22H52ZM56.5 14.3V19.7H66.5V14.3Z" fillRule="evenodd" />
                <path d="M94 2H101V22H75V11H88V14.2H82V18.6H94Z" />
                <path d="M102 11H117V13.7H108V15.2H113V17.8H108V19.3H117V22H102Z" />
                <path d="M118.5 11H123.5L131 17.6V11H136V22H131L123.5 15.4V22H118.5Z" />
                <path d="M137 11H158V14.2H150.6V22H145V14.2H137Z" />
                <path d="M159.5 11H175.5V13.7H165.5V15.2H171V17.8H165.5V19.3H176V22H159.5Z" />
            </g>
        </svg>
    );
}

export function Logo({ subtitulo = true }: { subtitulo?: boolean }) {
    return (
        <span className="group inline-flex items-center gap-2.5 text-brand-ink">
            <Simbolo className="size-10 transition-transform duration-500 ease-out-soft group-hover:rotate-90" />
            <span className="flex flex-col gap-[5px] leading-none">
                <NomeProdente />
                {subtitulo && <small className="whitespace-nowrap text-[9px] font-medium tracking-[.19em] text-ink-2">CLÍNICA ODONTOLÓGICA</small>}
            </span>
        </span>
    );
}
