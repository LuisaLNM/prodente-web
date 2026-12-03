import { useEffect } from 'react';
import { MotionConfig, useReducedMotion } from 'motion/react';
import './site.css';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { Carousel } from './components/Carousel';
import { Faixa } from './components/Faixa';
import { Tratamentos } from './components/Tratamentos';
import { Sobre } from './components/Sobre';
import { ComoAgendar } from './components/ComoAgendar';
import { Clinica } from './components/Clinica';
import { Rodape } from './components/Rodape';
import { rolarPara, useRolagemSuave } from './components/rolagem';

/*
 * Página inicial do site da Prodente (rota "/").
 * Só monta as seções; cada uma vive em site/components/.
 *
 * MotionConfig reducedMotion="user": se o sistema do visitante pede menos movimento,
 * a Motion troca deslocamentos por simples aparecer/sumir em todas as animações.
 * A rolagem suave (Lenis) também só liga quando não há esse pedido.
 */
export default function SitePage() {
    const reduzir = useReducedMotion();
    useRolagemSuave(!reduzir);

    useEffect(() => {
        document.title = 'Prodente · Clínica Odontológica em Januária – MG';
        // Chegou com #secao na URL (ex.: link do rodapé de outra página)? Rola até ela.
        const id = window.location.hash.slice(1);
        if (id) setTimeout(() => rolarPara(id), 300);
    }, []);

    return (
        <MotionConfig reducedMotion="user">
            <a
                href="#conteudo"
                className="sr-only z-[60] rounded-full bg-btn px-4 py-2 text-on-btn focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
            >
                Pular para o conteúdo
            </a>
            <Header />
            <main id="conteudo">
                <Hero />
                <Carousel />
                <Tratamentos />
                <Faixa />
                <div className="h-16 md:h-24" aria-hidden="true" />
                <Sobre />
                <ComoAgendar />
                <Clinica />
            </main>
            <Rodape />
        </MotionConfig>
    );
}
