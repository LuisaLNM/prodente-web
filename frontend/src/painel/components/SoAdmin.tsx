import { ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../lib/auth';
import { EmptyState } from '../ui/Display';

/**
 * Protege telas de administrador no React (se alguém da Recepção digitar a URL).
 * É só conforto visual: quem barra de verdade é o servidor (middleware can:admin → 403).
 */
export function SoAdmin({ children }: { children: ReactNode }) {
    const { usuario } = useAuth();
    if (usuario?.admin) return <>{children}</>;
    return (
        <EmptyState
            icone={ShieldAlert}
            titulo="Acesso restrito ao administrador"
            texto="Esta área só está disponível para o perfil Administrador."
            acao={
                <Link to="/painel" className="text-sm font-medium text-brand-ink hover:underline">
                    Voltar ao início
                </Link>
            }
        />
    );
}
