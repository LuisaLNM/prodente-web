<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Procedure, triggers e view do trabalho de Banco de Dados.
 *
 * No script original existe "DELIMITER $$" porque o cliente mysql precisa saber
 * onde termina cada comando. Aqui cada comando é enviado sozinho com
 * DB::unprepared(), então o DELIMITER não é necessário.
 *
 * As mesmas regras também são checadas no PHP (App\Services\Agenda) para dar
 * mensagens amigáveis antes de chegar ao banco. O banco é a última barreira:
 * mesmo que alguém pule o PHP, ele não aceita horário inválido.
 */
return new class extends Migration
{
    public function up(): void
    {
        // "migrate:fresh" apaga tabelas e views, mas não procedures: removemos antes de recriar.
        DB::unprepared('DROP PROCEDURE IF EXISTS valida_atendimento');

        DB::unprepared(<<<'SQL'
            CREATE PROCEDURE valida_atendimento(
              IN p_codigo   INT,
              IN p_datahora DATETIME,
              IN p_codtipo  INT,
              IN p_status   VARCHAR(10))
            proc: BEGIN
              DECLARE v_dur INT;
              DECLARE v_ini TIME;
              DECLARE v_fim TIME;
              DECLARE v_dia INT;
              DECLARE v_conflitos INT;

              IF p_status = 'Cancelado' THEN
                LEAVE proc;
              END IF;

              SELECT Duracao INTO v_dur FROM tipo_atendimento WHERE Codigo = p_codtipo;
              SET v_ini = TIME(p_datahora);
              SET v_fim = ADDTIME(v_ini, SEC_TO_TIME(v_dur * 60));
              SET v_dia = DAYOFWEEK(p_datahora);

              IF SECOND(v_ini) <> 0 OR MOD(MINUTE(v_ini), 15) <> 0 THEN
                SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'O atendimento deve começar em múltiplos de 15 minutos.';
              END IF;

              IF v_dia = 1
                 OR (v_dia = 7 AND NOT (v_ini >= TIME '08:00:00' AND v_fim <= TIME '12:00:00'))
                 OR (v_dia BETWEEN 2 AND 6 AND NOT (
                       (v_ini >= TIME '08:00:00' AND v_fim <= TIME '12:00:00') OR
                       (v_ini >= TIME '13:30:00' AND v_fim <= TIME '18:00:00'))) THEN
                SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Fora do horário de funcionamento da clínica.';
              END IF;

              SELECT COUNT(*) INTO v_conflitos
                FROM atendimento a
                JOIN tipo_atendimento t ON t.Codigo = a.CodTipo
               WHERE a.Status <> 'Cancelado'
                 AND NOT (a.Codigo <=> p_codigo)
                 AND a.DataHora < p_datahora + INTERVAL v_dur MINUTE
                 AND a.DataHora + INTERVAL t.Duracao MINUTE > p_datahora;

              IF v_conflitos > 0 THEN
                SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Conflito de horário: já existe atendimento nesse intervalo.';
              END IF;
            END
        SQL);

        DB::unprepared(<<<'SQL'
            CREATE TRIGGER tg_atendimento_bi BEFORE INSERT ON atendimento
            FOR EACH ROW
            BEGIN
              CALL valida_atendimento(NEW.Codigo, NEW.DataHora, NEW.CodTipo, NEW.Status);
            END
        SQL);

        DB::unprepared(<<<'SQL'
            CREATE TRIGGER tg_atendimento_bu BEFORE UPDATE ON atendimento
            FOR EACH ROW
            BEGIN
              IF NEW.DataHora <> OLD.DataHora
                 OR NEW.CodTipo <> OLD.CodTipo
                 OR (OLD.Status = 'Cancelado' AND NEW.Status <> 'Cancelado') THEN
                CALL valida_atendimento(NEW.Codigo, NEW.DataHora, NEW.CodTipo, NEW.Status);
              END IF;
            END
        SQL);

        foreach (['bi' => 'INSERT', 'bu' => 'UPDATE'] as $sufixo => $evento) {
            DB::unprepared(<<<SQL
                CREATE TRIGGER tg_paciente_{$sufixo} BEFORE {$evento} ON paciente
                FOR EACH ROW
                BEGIN
                  IF NEW.DataNasc > CURDATE() THEN
                    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Data de nascimento não pode ser futura.';
                  END IF;
                END
            SQL);
        }

        DB::unprepared(<<<'SQL'
            CREATE OR REPLACE VIEW vw_agenda AS
            SELECT a.Codigo,
                   a.DataHora,
                   a.DataHora + INTERVAL t.Duracao MINUTE          AS DataHoraFim,
                   p.Nome                                          AS Paciente,
                   p.CPF,
                   t.NomeTipo                                      AS Atendimento,
                   a.Status,
                   a.Valor,
                   a.MetodoPagamento,
                   (a.Status = 'Concluido' AND a.Valor IS NULL)    AS PagamentoPendente,
                   COALESCE(u.Nome, 'Site')                        AS RegistradoPor
              FROM atendimento a
              JOIN paciente p          ON p.CPF = a.CPFpaciente
              JOIN tipo_atendimento t  ON t.Codigo = a.CodTipo
              LEFT JOIN usuario u      ON u.Codigo = a.CodUsuario
        SQL);
    }

    public function down(): void
    {
        DB::unprepared('DROP VIEW IF EXISTS vw_agenda');
        foreach (['tg_atendimento_bi', 'tg_atendimento_bu', 'tg_paciente_bi', 'tg_paciente_bu'] as $t) {
            DB::unprepared("DROP TRIGGER IF EXISTS {$t}");
        }
        DB::unprepared('DROP PROCEDURE IF EXISTS valida_atendimento');
    }
};
