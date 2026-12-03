<?php

/*
 | Credenciais de serviços externos. Os VALORES ficam no .env (fora do Git)
 | e nas variáveis de ambiente da Vercel; aqui só lemos.
 */
return [

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CLIENT_SECRET'),
        'redirect' => env('GOOGLE_REDIRECT_URI'),
    ],

    'turnstile' => [
        'secret' => env('TURNSTILE_SECRET_KEY'),   // secreta: só o servidor conhece
    ],

];
