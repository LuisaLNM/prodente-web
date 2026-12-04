<?php

namespace Tests\Feature;

use App\Models\Atendimento;
use App\Models\Paciente;
use App\Models\Usuario;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * Testes automáticos de segurança e de regras de negócio.
 * Rodam no CI (GitHub Actions) a cada push: se algum falhar, nada é publicado.
 *
 * Rodar localmente:  php artisan test
 */
class SegurancaTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    protected string $seeder = DatabaseSeeder::class;

    protected function setUp(): void
    {
        parent::setUp();
        // Simula o navegador vindo do próprio site (o Sanctum só abre sessão para o domínio do site).
        $this->withHeader('Referer', 'http://localhost:5173/painel/login');
    }

    private function admin(): Usuario
    {
        return Usuario::where('Login', 'richard')->first();
    }

    private function recepcao(): Usuario
    {
        return Usuario::where('Login', 'recepcao')->first();
    }

    /** Próximo dia útil (seg–sex) a partir de amanhã, para testar agendamentos. */
    private function proximoDiaUtil(int $pular = 1): Carbon
    {
        $d = now()->startOfDay()->addDays($pular);
        while ($d->isWeekend()) {
            $d->addDay();
        }

        return $d;
    }

    // ---------- Autenticação ----------

    public function test_login_correto_funciona_e_nao_devolve_a_senha(): void
    {
        $r = $this->postJson('/api/login', ['login' => 'richard', 'senha' => 'Prodente@2026']);
        $r->assertOk()->assertJsonPath('usuario.login', 'richard')->assertJsonMissingPath('usuario.Senha');
        $this->assertStringNotContainsString('argon2', $r->getContent());
    }

    public function test_mensagem_de_erro_e_igual_para_usuario_inexistente_e_senha_errada(): void
    {
        $a = $this->postJson('/api/login', ['login' => 'richard', 'senha' => 'errada'])->json('errors.login.0');
        $b = $this->postJson('/api/login', ['login' => 'naoexiste', 'senha' => 'errada'])->json('errors.login.0');
        $this->assertSame($a, $b); // anti-enumeração de usuários
    }

    public function test_conta_bloqueia_apos_cinco_senhas_erradas(): void
    {
        $this->withoutMiddleware(ThrottleRequests::class);
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', ['login' => 'recepcao', 'senha' => 'errada'])->assertStatus(422);
        }
        // Agora nem a senha certa entra (força bruta interrompida).
        $this->postJson('/api/login', ['login' => 'recepcao', 'senha' => 'Prodente@2026'])
            ->assertStatus(422)->assertJsonPath('errors.login.0', 'Muitas tentativas. Aguarde alguns minutos e tente de novo.');
    }

    public function test_rate_limit_no_login(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/login', ['login' => 'x', 'senha' => 'y']);
        }
        $this->postJson('/api/login', ['login' => 'x', 'senha' => 'y'])->assertStatus(429);
    }

    public function test_usuario_inativo_nao_entra(): void
    {
        $this->postJson('/api/login', ['login' => 'auxiliar', 'senha' => 'Prodente@2026'])->assertStatus(422);
    }

    public function test_senhas_estao_com_hash_argon2id_no_banco(): void
    {
        foreach (DB::table('usuario')->pluck('Senha') as $hash) {
            $this->assertStringStartsWith('$argon2id$', $hash);
        }
    }

    // ---------- Controle de acesso ----------

    public function test_rotas_do_painel_exigem_login(): void
    {
        foreach (['/api/pacientes', '/api/atendimentos', '/api/dashboard', '/api/usuarios', '/api/me'] as $rota) {
            $this->getJson($rota)->assertStatus(401);
        }
    }

    public function test_recepcao_nao_acessa_rotas_de_admin(): void
    {
        $this->actingAs($this->recepcao());
        $this->getJson('/api/usuarios')->assertStatus(403);
        $this->getJson('/api/auditoria')->assertStatus(403);
        $this->postJson('/api/tipos', ['nome' => 'X', 'duracao' => 30])->assertStatus(403);
        $p = Paciente::first();
        $this->deleteJson("/api/pacientes/{$p->Uuid}")->assertStatus(403);
        // e não vê faturamento no dashboard
        $this->getJson('/api/dashboard')->assertOk()->assertJsonMissingPath('kpis.receitaMes');
    }

    public function test_paciente_nao_e_acessivel_pelo_cpf_na_url(): void
    {
        $this->actingAs($this->admin());
        $p = Paciente::first();
        $this->getJson("/api/pacientes/{$p->CPF}")->assertStatus(404); // IDOR: só o Uuid aleatório funciona
        $this->getJson("/api/pacientes/{$p->Uuid}")->assertOk();
    }

    public function test_listagem_nao_expoe_cpf_completo_nem_dado_de_saude(): void
    {
        $this->actingAs($this->recepcao());
        $json = $this->getJson('/api/pacientes?por_pagina=100')->assertOk()->getContent();
        $this->assertStringNotContainsString('15881399803', $json);
        $this->assertStringNotContainsString('losartana', $json);
    }

    // ---------- Injeção e validação ----------

    public function test_busca_com_sql_injection_nao_quebra_nem_vaza(): void
    {
        $this->actingAs($this->admin());
        $this->getJson('/api/pacientes?busca='.urlencode("' OR 1=1 -- "))->assertOk()->assertJsonPath('meta.total', 0);
        $this->getJson('/api/atendimentos?ordem='.urlencode('asc; DROP TABLE paciente'))->assertStatus(422);
        $this->assertTrue(DB::getSchemaBuilder()->hasTable('paciente'));
    }

    public function test_nome_com_script_e_recusado(): void
    {
        $this->actingAs($this->admin());
        $this->postJson('/api/pacientes', [
            'cpf' => '52998224725', 'nome' => '<script>alert(1)</script>',
            'endereco' => ['bairro' => 'Centro', 'cidade' => 'Januária', 'uf' => 'MG'],
        ])->assertStatus(422)->assertJsonValidationErrors('nome');
    }

    public function test_cpf_invalido_e_recusado(): void
    {
        $this->actingAs($this->admin());
        $this->postJson('/api/pacientes', [
            'cpf' => '11111111111', 'nome' => 'Fulano de Tal',
            'endereco' => ['bairro' => 'Centro', 'cidade' => 'Januária', 'uf' => 'MG'],
        ])->assertJsonValidationErrors('cpf');
    }

    public function test_mass_assignment_nao_altera_cpf_nem_perfil(): void
    {
        $this->actingAs($this->admin());
        $p = Paciente::first();
        $this->putJson("/api/pacientes/{$p->Uuid}", [
            'cpf' => '52998224725', 'nome' => $p->Nome,
            'endereco' => ['bairro' => 'Centro', 'cidade' => 'Januária', 'uf' => 'MG'],
        ])->assertJsonValidationErrors('cpf'); // CPF é "prohibited" na edição

        $u = new Usuario(['Nome' => 'X', 'Login' => 'x', 'Perfil' => 'Admin', 'Ativo' => true]);
        $this->assertNull($u->Perfil); // Perfil fora do $fillable: ignorado
    }

    public function test_editar_paciente_sem_cpf_mantem_o_cpf(): void
    {
        $this->actingAs($this->admin());
        $p = Paciente::first();
        $this->putJson("/api/pacientes/{$p->Uuid}", [
            'nome' => $p->Nome, 'telefone' => '(38) 99999-0000',
            'endereco' => ['bairro' => 'Centro', 'cidade' => 'Januária', 'uf' => 'MG'],
        ])->assertOk();
        $this->assertSame($p->CPF, $p->fresh()->CPF);
        $this->assertSame('38999990000', $p->fresh()->Telefone);
    }

    public function test_tipo_em_uso_nao_pode_ser_excluido(): void
    {
        $this->actingAs($this->admin());
        $tipo = Atendimento::first()->CodTipo; // um tipo que já tem atendimentos

        $this->deleteJson("/api/tipos/{$tipo}")
            ->assertStatus(409)
            ->assertJsonPath('message', 'Este tipo já foi usado em atendimentos. Desative-o em vez de excluir.');
        $this->assertDatabaseHas('tipo_atendimento', ['Codigo' => $tipo]);

        // Mesmo que alguém pule o PHP, a chave estrangeira do banco também impede.
        $this->expectException(QueryException::class);
        DB::table('tipo_atendimento')->where('Codigo', $tipo)->delete();
    }

    public function test_tipo_sem_uso_pode_ser_excluido_so_por_admin(): void
    {
        $this->actingAs($this->admin());
        $id = $this->postJson('/api/tipos', ['nome' => 'Tipo de teste', 'duracao' => 30])->assertCreated()->json('data.codigo');

        $this->actingAs($this->recepcao());
        $this->deleteJson("/api/tipos/{$id}")->assertForbidden();

        $this->actingAs($this->admin());
        $this->deleteJson("/api/tipos/{$id}")->assertNoContent();
        $this->assertDatabaseMissing('tipo_atendimento', ['Codigo' => $id]);
    }

    // ---------- Criptografia ----------

    public function test_informacoes_de_saude_ficam_criptografadas_no_banco(): void
    {
        $bruto = DB::table('paciente')->where('CPF', '15881399803')->value('InfAdicionais');
        $this->assertStringNotContainsString('losartana', $bruto);
        $this->assertSame('Hipertensa, usa losartana', Paciente::find('15881399803')->InfAdicionais);
    }

    // ---------- Agendamento público ----------

    private function agendamento(array $extra = []): array
    {
        $d = $this->proximoDiaUtil(3);

        return array_merge([
            'nome' => 'Visitante Teste', 'cpf' => '529.982.247-25', 'telefone' => '(38) 99999-0000',
            'endereco' => ['bairro' => 'Centro', 'cidade' => 'Januária', 'uf' => 'MG'],
            'tipo' => 1, 'data' => $d->toDateString(), 'hora' => '11:30', 'consentimento' => true,
        ], $extra);
    }

    public function test_agendamento_publico_exige_consentimento(): void
    {
        $this->postJson('/api/publico/agendamentos', $this->agendamento(['consentimento' => false]))
            ->assertJsonValidationErrors('consentimento');
    }

    public function test_agendamento_publico_nao_revela_paciente_existente(): void
    {
        Atendimento::whereDate('DataHora', $this->proximoDiaUtil(3))->delete();
        $novo = $this->postJson('/api/publico/agendamentos', $this->agendamento())->assertCreated();
        $existente = $this->postJson('/api/publico/agendamentos', $this->agendamento([
            'cpf' => '15881399803', 'hora' => '08:00', 'nome' => 'Outra Pessoa',
        ]))->assertCreated();

        $this->assertSame(array_keys($novo->json()), array_keys($existente->json()));
        $this->assertStringNotContainsString('Maria', $existente->getContent());
        $this->assertSame('Maria das Graças Silva', Paciente::find('15881399803')->Nome); // nada sobrescrito
        $this->assertDatabaseHas('consentimento', ['CPFpaciente' => '52998224725', 'Tipo' => 'privacidade']);
    }

    public function test_nao_aceita_horario_ocupado_nem_fora_do_expediente(): void
    {
        Atendimento::whereDate('DataHora', $this->proximoDiaUtil(3))->delete();
        $this->postJson('/api/publico/agendamentos', $this->agendamento())->assertCreated();
        $this->postJson('/api/publico/agendamentos', $this->agendamento(['cpf' => '15881399803']))
            ->assertJsonValidationErrors('hora'); // conflito
        $this->postJson('/api/publico/agendamentos', $this->agendamento(['hora' => '12:30']))
            ->assertJsonValidationErrors('hora'); // horário de almoço
    }

    public function test_trigger_do_banco_barra_conflito_mesmo_sem_passar_pelo_php(): void
    {
        $a = Atendimento::where('Status', 'Agendado')->first();
        $this->expectException(QueryException::class);
        DB::table('atendimento')->insert([
            'DataHora' => $a->DataHora, 'CPFpaciente' => '15881399803', 'CodTipo' => 1, 'Status' => 'Agendado',
        ]);
    }

    // ---------- Cabeçalhos e erros ----------

    public function test_cabecalhos_de_seguranca(): void
    {
        $r = $this->getJson('/api/publico/tipos');
        $r->assertOk();
        $r->assertHeader('Cache-Control', 'no-store, private');
        $r->assertHeader('X-Content-Type-Options', 'nosniff');
        $r->assertHeader('X-Frame-Options', 'DENY');
        $this->assertStringContainsString("frame-ancestors 'none'", $r->headers->get('Content-Security-Policy'));
    }

    public function test_rota_inexistente_da_api_nao_revela_detalhes(): void
    {
        $this->getJson('/api/admin/.env')->assertStatus(404)->assertExactJson(['message' => 'Não encontrado.']);
    }

    public function test_registro_inexistente_nao_revela_nome_da_classe(): void
    {
        // Sem o tratamento, o Laravel responderia "No query results for model [App\Models\Paciente] ...".
        $this->actingAs($this->admin());
        $this->getJson('/api/pacientes/00000000-0000-4000-8000-000000000000')
            ->assertStatus(404)->assertExactJson(['message' => 'Não encontrado.']);
        $this->getJson('/api/atendimentos/999999')->assertStatus(404)->assertExactJson(['message' => 'Não encontrado.']);
    }

    public function test_mensagens_de_erro_em_portugues(): void
    {
        // Validação: frase em português, não a chave "validation.required".
        $this->postJson('/api/publico/agendamentos', [])
            ->assertStatus(422)->assertJsonPath('errors.nome.0', 'Preencha o nome.');
        $this->getJson('/api/me')->assertStatus(401)->assertJsonPath('message', 'Faça login para continuar.');
    }

    // ---------- Ordem das ações (o que o site não deixa, o servidor também não aceita) ----------

    public function test_agendamento_publico_respeita_a_janela_de_60_dias(): void
    {
        // O calendário do site só mostra 60 dias; chamando a API direto também não pode passar disso.
        $longe = now()->startOfDay()->addDays(90);
        while ($longe->isWeekend()) {
            $longe->addDay();
        }
        $this->postJson('/api/publico/agendamentos', $this->agendamento(['data' => $longe->toDateString(), 'hora' => '08:00']))
            ->assertStatus(422)->assertJsonValidationErrors('data');
        $this->assertStringContainsString('Só é possível agendar até', $this->postJson('/api/publico/agendamentos',
            $this->agendamento(['data' => $longe->toDateString(), 'hora' => '08:00']))->json('errors.data.0'));
    }

    public function test_agendamento_publico_fora_do_expediente_explica_o_motivo(): void
    {
        $domingo = now()->startOfDay()->next(Carbon::SUNDAY);
        $msg = $this->postJson('/api/publico/agendamentos', $this->agendamento(['data' => $domingo->toDateString(), 'hora' => '09:00']))
            ->assertStatus(422)->json('errors.hora.0');
        $this->assertStringContainsString('fora do expediente', $msg); // e não "acabou de ser ocupado"
    }

    public function test_nao_marca_concluido_ou_falta_antes_do_horario(): void
    {
        $this->actingAs($this->recepcao());
        $dia = $this->proximoDiaUtil(3);
        Atendimento::whereDate('DataHora', $dia)->delete();
        $id = $this->postJson('/api/atendimentos', [
            'paciente' => Paciente::find('15881399803')->Uuid, 'tipo' => 1, 'data' => $dia->toDateString(), 'hora' => '08:00',
        ])->assertCreated()->json('data.id');

        $this->putJson("/api/atendimentos/{$id}", ['status' => 'Concluido'])->assertJsonValidationErrors('status');
        $this->putJson("/api/atendimentos/{$id}", ['status' => 'Faltou'])->assertJsonValidationErrors('status');
        $this->putJson("/api/atendimentos/{$id}", ['status' => 'Cancelado'])->assertOk(); // cancelar pode
    }

    public function test_usuario_desativado_perde_o_acesso_na_hora(): void
    {
        $u = $this->recepcao();
        $this->actingAs($u)->getJson('/api/me')->assertOk();

        // O Admin desativa a conta enquanto a pessoa ainda está com o painel aberto.
        $u->forceFill(['Ativo' => false])->save();

        $this->getJson('/api/me')->assertStatus(401)->assertJsonPath('message', 'Seu acesso foi desativado. Fale com o administrador.');
    }
}
