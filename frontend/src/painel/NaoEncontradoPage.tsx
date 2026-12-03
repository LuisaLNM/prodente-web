import { useEffect } from 'react';
import { Link } from 'react-router';
import { SearchX } from 'lucide-react';
import { Card, EmptyState } from './ui/Display';

/** Endereço do painel que não existe (ex.: /painel/qualquer). Fica dentro do layout, com o menu. */
export default function NaoEncontradoPage() {
    useEffect(() => {
        document.title = 'Página não encontrada · Painel Prodente';
    }, []);

    return (
        <Card>
            <EmptyState
                icone={SearchX}
                titulo="Página não encontrada"
                texto="Este endereço não existe no painel. Use o menu ao lado ou volte para o início."
                acao={
                    <Link to="/painel" className="inline-flex h-10 items-center rounded-full bg-btn px-5 text-sm font-medium text-on-btn">
                        Ir para o início do painel
                    </Link>
                }
            />
        </Card>
    );
}
