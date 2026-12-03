import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Vite: compila React + TypeScript + Tailwind.
// Em desenvolvimento (npm run dev) recarrega a tela na hora a cada alteração.
// Em produção (npm run build) gera arquivos otimizados em public/build.
export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            refresh: true,
        }),
        react(),
        tailwindcss(),
    ],
    resolve: {
        alias: { '@': '/resources/js' },
    },
    server: {
        // IPv4 explícito: o Chrome não aceita endereço IPv6 ([::1]) dentro da CSP
        host: '127.0.0.1',
        watch: { ignored: ['**/storage/framework/views/**'] },
    },
    build: {
        sourcemap: false, // não publica o código-fonte original em produção
    },
});
