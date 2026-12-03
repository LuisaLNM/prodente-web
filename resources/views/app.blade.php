<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="color-scheme" content="light dark">
    <meta name="theme-color" content="#08784D">
    <meta name="description" content="Prodente, clínica odontológica do Dr. Richard Normanha Medina em Januária – MG. Agende sua consulta online.">
    {{-- Painel e login não aparecem no Google --}}
    @if (request()->is('painel*'))
        <meta name="robots" content="noindex, nofollow">
    @endif
    <title>Prodente · Clínica Odontológica</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
    {{-- Chave PÚBLICA do Turnstile (a secreta nunca sai do servidor) --}}
    <meta name="turnstile-site-key" content="{{ config('services.turnstile.site_key') }}">
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.tsx'])
</head>
<body>
    <div id="root"></div>
    <noscript>Ative o JavaScript para usar o site da Prodente. Telefone: (38) 3621-4822.</noscript>
</body>
</html>
