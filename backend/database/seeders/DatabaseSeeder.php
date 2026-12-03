<?php

namespace Database\Seeders;

use App\Models\Atendimento;
use App\Models\Endereco;
use App\Models\Paciente;
use App\Models\TipoAtendimento;
use App\Models\Usuario;
use App\Services\Agenda;
use App\Support\Cpf;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

/**
 * Dados de exemplo.
 * 1) Os mesmos dados do script da disciplina (tipos, usuários, endereços, pacientes, atendimentos).
 * 2) Mais pacientes e atendimentos gerados em torno da data de hoje, para o painel
 *    ter agenda cheia na apresentação. A geração usa uma "semente" fixa (mt_srand),
 *    então roda sempre igual.
 *
 * Rodar:  php artisan migrate:fresh --database=migrator --seed
 * Senha de todos os usuários de exemplo: Prodente@2026  (TROQUE em produção)
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        mt_srand(20261204);

        $tipos = [
            [1, 'Avaliação e consulta', 30, 120, 'Exame clínico completo, plano de tratamento e orçamento.'],
            [2, 'Limpeza (profilaxia)', 45, 180, 'Remoção de placa e tártaro, polimento e orientação de higiene.'],
            [3, 'Restauração', 60, 250, 'Tratamento de cáries com resina na cor natural do dente.'],
            [4, 'Tratamento de canal', 90, 900, 'Endodontia para salvar o dente em vez de extraí-lo.'],
            [5, 'Extração', 60, 300, 'Remoção de dentes, inclusive sisos, com anestesia local.'],
            [6, 'Clareamento', 60, 800, 'Clareamento em consultório com acompanhamento das sessões.'],
            [7, 'Prótese e moldagem', 45, 650, 'Moldagem, prova e ajuste de próteses, coroas e pontes.'],
            [8, 'Urgência', 30, 150, 'Dor, fratura ou inchaço. Atendimento no mesmo dia se houver horário.'],
        ];
        foreach ($tipos as [$cod, $nome, $dur, $valor, $desc]) {
            $t = new TipoAtendimento(['NomeTipo' => $nome, 'Duracao' => $dur, 'Valor' => $valor, 'Descricao' => $desc]);
            $t->Codigo = $cod;
            $t->save();
        }

        // Perfil e Ativo não estão no $fillable, então são definidos um a um (de propósito).
        foreach ([[1, 'Dr. Richard Normanha Medina', 'richard', 'Admin', true], [2, 'Recepção', 'recepcao', 'Recepcao', true], [3, 'Auxiliar (temporário)', 'auxiliar', 'Recepcao', false]] as [$cod, $nome, $login, $perfil, $ativo]) {
            $u = new Usuario(['Nome' => $nome, 'Login' => $login]);
            $u->Codigo = $cod;
            $u->Senha = 'Prodente@2026'; // o cast "hashed" transforma em Argon2id
            $u->Perfil = $perfil;
            $u->Ativo = $ativo;
            $u->save();
        }

        $enderecos = [
            ['Rua São Pedro', '245', 'Centro', 'Januária', 'MG', '39480000'],
            ['Rua das Flores', '88', 'Vila Nova', 'Januária', 'MG', '39480000'],
            ['Av. Brasil', '1020', 'São Vicente', 'Januária', 'MG', '39480000'],
            ['Rua Tiradentes', '17', 'Centro', 'Januária', 'MG', '39480000'],
            ['Rua Sete de Setembro', '310', 'Jardim Primavera', 'Januária', 'MG', null],
            ['Rua Santos Dumont', 's/n', 'Santa Isabel', 'Januária', 'MG', '39480000'],
            ['Rua Padre Henrique', '56', 'Centro', 'Itacarambi', 'MG', '39470000'],
            ['Av. Getúlio Vargas', '742', 'Cidade Nova', 'Januária', 'MG', '39480000'],
            ['Rua da Matriz', '9', 'Centro', 'São Francisco', 'MG', '39300000'],
            ['Rua do Rosário', '120A', 'Vila Nova', 'Januária', 'MG', null],
        ];
        foreach ($enderecos as [$rua, $num, $bairro, $cidade, $uf, $cep]) {
            Endereco::create(['Rua' => $rua, 'Numero' => $num, 'Bairro' => $bairro, 'Cidade' => $cidade, 'UF' => $uf, 'CEP' => $cep]);
        }

        $pacientes = [
            ['15881399803', 'Maria das Graças Silva', '38985246098', '1968-04-12', 'Hipertensa, usa losartana', 1],
            ['69879730917', 'Carlos Henrique Lima', '38991230456', '1985-09-03', null, 2],
            ['11417075350', 'Ana Beatriz Souza', '38998761234', '1994-01-27', 'Alergia a penicilina', 3],
            ['64556815177', 'João Pedro Santos', '38999874512', '2009-06-15', 'Usa aparelho ortodôntico', 3],
            ['88447294072', 'Fernanda Rocha Mendes', '38988120077', '1990-11-30', 'Gestante (2º trimestre)', 4],
            ['55761698757', 'Antônio Carlos Ribeiro', '38984556120', '1952-02-08', 'Diabetes tipo 2', 5],
            ['16897684600', 'Juliana Martins', '38997001122', '1999-07-21', null, 6],
            ['97880932054', 'Sebastião Ferreira', '38992345678', '1961-12-05', 'Ansiedade com agulhas: preferir anestesia tópica antes', 7],
            ['81967273138', 'Larissa Cardoso', '38986543210', '2001-03-14', null, 8],
            ['77848648842', 'Paulo Roberto Dias', '38993216547', '1977-08-19', null, 9],
            ['76634400210', 'Helena Prates', '3836214455', '1983-05-02', null, 10],
            ['97875347718', 'Gustavo Mendes', '38990011223', '1996-10-10', null, 2],
        ];
        foreach ($pacientes as [$cpf, $nome, $tel, $nasc, $info, $end]) {
            Paciente::create(['CPF' => $cpf, 'Nome' => $nome, 'Telefone' => $tel, 'DataNasc' => $nasc, 'InfAdicionais' => $info, 'CodEndereco' => $end]);
        }

        // Pacientes extras (gerados) para a agenda ter movimento.
        $extras = ['Mariana Alves Pereira', 'Luiz Fernando Costa', 'Patrícia Gomes', 'Rafael Oliveira', 'Beatriz Fernandes', 'Camila Barbosa', 'Thiago Araújo', 'Marcos Vinícius Teixeira', 'Aline Correia', 'Eduardo Nunes', 'Vanessa Moreira', 'Letícia Freitas', 'Diego Batista', 'Renata Pires', 'Gabriela Castro', 'Felipe Monteiro', 'Isabela Cunha', 'José Raimundo Neves'];
        $bairros = ['Centro', 'Vila Nova', 'São Vicente', 'Jardim Primavera', 'Santa Isabel', 'Cidade Nova'];
        $ruas = ['Rua São Pedro', 'Rua das Flores', 'Av. Brasil', 'Rua Tiradentes', 'Rua da Matriz', 'Rua do Rosário'];
        foreach ($extras as $nome) {
            $e = Endereco::create(['Rua' => $ruas[mt_rand(0, 5)], 'Numero' => (string) mt_rand(10, 999), 'Bairro' => $bairros[mt_rand(0, 5)], 'Cidade' => 'Januária', 'UF' => 'MG', 'CEP' => '39480000']);
            Paciente::create([
                'CPF' => Cpf::gerar(), 'Nome' => $nome, 'Telefone' => '389'.mt_rand(80000000, 99999999),
                'DataNasc' => sprintf('%d-%02d-%02d', mt_rand(1950, 2010), mt_rand(1, 12), mt_rand(1, 28)), 'CodEndereco' => $e->Codigo,
            ]);
        }

        // Atendimentos da disciplina (outubro/novembro de 2026).
        $historico = [
            ['2026-10-05 08:00', '15881399803', 1, 2, 120, 'Pix', 'Concluido', null],
            ['2026-10-05 09:00', '69879730917', 2, 2, 180, 'Débito', 'Concluido', null],
            ['2026-10-14 14:00', '11417075350', 4, 1, 900, 'Crédito', 'Concluido', 'Canal no dente 36. Retorno para restauração definitiva.'],
            ['2026-10-21 08:30', '11417075350', 3, null, 250, 'Pix', 'Concluido', 'Restauração definitiva do 36 em resina.'],
            ['2026-10-24 09:00', '64556815177', 6, 2, 800, 'Crédito', 'Concluido', 'Primeira sessão de clareamento; segunda em 15 dias.'],
            ['2026-11-03 10:00', '88447294072', 5, 1, 300, 'Dinheiro', 'Concluido', 'Extração do 48 (siso). Retorno em 7 dias.'],
            ['2026-11-10 10:00', '88447294072', 1, 2, null, null, 'Concluido', 'Retorno pós-extração: cicatrização normal.'],
            ['2026-11-11 13:30', '55761698757', 7, 2, 650, 'Convênio', 'Concluido', 'Moldagem para prótese parcial superior.'],
            ['2026-11-12 08:00', '16897684600', 2, null, null, null, 'Faltou', null],
            ['2026-11-13 15:00', '97880932054', 8, 2, 150, 'Pix', 'Concluido', 'Dor no 26, pulpite. Indicado tratamento de canal.'],
            ['2026-11-16 08:00', '81967273138', 2, null, 180, 'Pix', 'Concluido', null],
            ['2026-11-16 08:45', '77848648842', 1, 2, null, null, 'Concluido', null],
            ['2026-11-16 14:00', '76634400210', 3, 2, null, null, 'Cancelado', 'Paciente pediu para remarcar.'],
            ['2026-11-18 08:00', '97880932054', 4, 2, 900, 'Pix', 'Concluido', 'Canal do 26.'],
            ['2026-11-18 09:30', '97875347718', 1, null, 120, 'Dinheiro', 'Concluido', null],
            ['2026-11-19 13:30', '15881399803', 2, null, null, null, 'Concluido', null],
            ['2026-11-20 10:30', '76634400210', 3, 2, 250, 'Débito', 'Concluido', null],
            ['2026-11-21 08:00', '69879730917', 6, null, 800, 'Crédito', 'Concluido', null],
            ['2026-11-23 16:15', '16897684600', 2, 2, 180, 'Pix', 'Concluido', 'Remarcado após falta em 12/11.'],
            ['2026-11-24 11:00', '64556815177', 8, null, 150, 'Pix', 'Concluido', null],
        ];
        foreach ($historico as [$dh, $cpf, $tipo, $usu, $valor, $metodo, $status, $obs]) {
            $this->atendimento($dh, $cpf, $tipo, $usu, $valor, $metodo, $status, $obs);
        }

        // Atendimentos gerados: de 25/11/2026 até 4 semanas à frente de hoje.
        $agenda = app(Agenda::class);
        $cpfs = Paciente::pluck('CPF')->all();
        $pesos = [1 => 22, 2 => 22, 3 => 18, 4 => 7, 5 => 8, 6 => 6, 7 => 7, 8 => 10];
        $duracoes = TipoAtendimento::pluck('Duracao', 'Codigo')->all();
        $precos = TipoAtendimento::pluck('Valor', 'Codigo')->all();
        $metodos = ['Pix', 'Pix', 'Pix', 'Crédito', 'Crédito', 'Débito', 'Dinheiro', 'Convênio'];
        $agora = now();

        for ($d = Carbon::parse('2026-11-25'); $d->lte($agora->copy()->addDays(28)); $d->addDay()) {
            $cap = $agenda->capacidade($d);
            if (! $cap) {
                continue;
            }
            $dif = $agora->copy()->startOfDay()->diffInDays($d, false);
            $meta = $dif < 0 ? 0.55 : ($dif < 7 ? 0.6 - $dif * 0.04 : max(0.08, 0.35 - $dif * 0.01));
            for ($tentativa = 0; $tentativa < 30; $tentativa++) {
                $ocupado = array_sum(array_map(fn ($o) => $o[1] - $o[0], $agenda->ocupadosNoPeriodo($d, $d)[$d->toDateString()] ?? []));
                if ($ocupado / $cap >= $meta) {
                    break;
                }
                $tipo = $this->sortear($pesos);
                $livres = $agenda->horariosLivres($d->copy(), $duracoes[$tipo], null, true);
                if (! $livres) {
                    continue;
                }
                $inicio = $d->copy()->addMinutes($livres[mt_rand(0, count($livres) - 1)]);
                $passado = $inicio->lt($agora);
                $status = 'Agendado';
                $valor = $metodo = null;
                if ($passado) {
                    $x = mt_rand(1, 100);
                    $status = $x <= 6 ? 'Faltou' : ($x <= 10 ? 'Cancelado' : 'Concluido');
                    if ($status === 'Concluido' && mt_rand(1, 100) <= 80) {
                        $valor = round($precos[$tipo] * (0.9 + mt_rand(0, 25) / 100) / 10) * 10;
                        $metodo = $metodos[mt_rand(0, count($metodos) - 1)];
                    }
                }
                $this->atendimento($inicio->format('Y-m-d H:i'), $cpfs[mt_rand(0, count($cpfs) - 1)], $tipo, mt_rand(0, 1) ? 2 : null, $valor, $metodo, $status, null);
            }
        }
    }

    private function atendimento(string $dataHora, string $cpf, int $tipo, ?int $usuario, $valor, ?string $metodo, string $status, ?string $obs): void
    {
        $a = new Atendimento([
            'DataHora' => $dataHora, 'CodTipo' => $tipo, 'Valor' => $valor,
            'MetodoPagamento' => $metodo, 'Status' => $status, 'Observacoes' => $obs,
        ]);
        $a->CPFpaciente = $cpf;
        $a->CodUsuario = $usuario;
        $a->Origem = $usuario ? 'Clinica' : 'Site';
        $a->save();
    }

    private function sortear(array $pesos): int
    {
        $x = mt_rand(1, array_sum($pesos));
        foreach ($pesos as $valor => $peso) {
            if (($x -= $peso) <= 0) {
                return $valor;
            }
        }

        return array_key_first($pesos);
    }
}
