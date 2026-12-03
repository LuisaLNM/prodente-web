import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

// Vite: compila React + TypeScript + Tailwind.
// - npm run dev   → servidor em http://localhost:5173 que recarrega a tela a cada alteração.
// - npm run build → arquivos otimizados em dist/ (é isso que vai para a Vercel).
//
// O backend (Laravel) roda separado em http://127.0.0.1:8000. O "proxy" abaixo faz o
// Vite repassar para ele tudo que começa com /api, /sanctum e /google. Assim, para o
// navegador, site e API têm o MESMO endereço: o cookie de sessão e o token CSRF
// funcionam sem precisar liberar CORS (menos superfície de ataque).
const backend = process.env.BACKEND_URL ?? 'http://127.0.0.1:8000';

export default defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: {
        alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
        port: 5173,
        strictPort: true,
        proxy: {
            '/api': backend,
            '/sanctum': backend,
            '/google': backend,
        },
    },
    build: {
        sourcemap: false, // não publica o código-fonte original em produção
    },
});
