import './styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Rotas from './Rotas';

/*
 * Ponto de entrada: só liga o React na <div id="root"> da página.
 * Fica sem componentes de propósito: assim o recarregamento rápido do Vite (HMR)
 * nunca executa este arquivo duas vezes.
 */
createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <Rotas />
    </StrictMode>,
);
