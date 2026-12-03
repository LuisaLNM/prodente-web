<?php

namespace App\Providers;

use App\Models\Usuario;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Em produção, todo link gerado pelo Laravel usa https://
        if ($this->app->environment('production')) {
            URL::forceScheme('https');
        }

        // Controle de acesso por perfil: "Gate::allows('admin')" / middleware "can:admin".
        Gate::define('admin', fn (Usuario $u) => $u->isAdmin());

        // Regra de senha forte usada no cadastro de usuários.
        Password::defaults(fn () => Password::min(10)->letters()->mixedCase()->numbers()->symbols()
            ->uncompromised()); // recusa senhas que já apareceram em vazamentos (haveibeenpwned, por k-anonimato)

        /*
         | Limites de requisições (contra força bruta e abuso / DoS).
         | Quando estoura, o Laravel responde 429 "Too Many Requests".
         */
        RateLimiter::for('login', fn (Request $r) => [
            Limit::perMinute(5)->by('login|'.mb_strtolower((string) $r->input('login')).'|'.$r->ip()),
            Limit::perMinute(20)->by('login-ip|'.$r->ip()),
        ]);
        RateLimiter::for('publico', fn (Request $r) => Limit::perMinute(60)->by($r->ip()));
        RateLimiter::for('agendar', fn (Request $r) => [
            Limit::perMinute(3)->by('agendar|'.$r->ip()),
            Limit::perDay(15)->by('agendar-dia|'.$r->ip()),
        ]);
        RateLimiter::for('api', fn (Request $r) => Limit::perMinute(180)->by($r->user()?->Codigo ?: $r->ip()));
    }
}
