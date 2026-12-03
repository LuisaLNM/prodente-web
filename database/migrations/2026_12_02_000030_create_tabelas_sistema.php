<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Tabelas novas, que só existem por causa do sistema web:
 *  - integracao_google: autorização OAuth de cada admin (token criptografado)
 *  - consentimento:     prova de que o paciente aceitou a Política de Privacidade (LGPD)
 *  - log_auditoria:     quem fez o quê e quando (rastreabilidade, LGPD art. 37)
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement(<<<'SQL'
            CREATE TABLE integracao_google (
              CodUsuario    INT          NOT NULL,
              RefreshToken  TEXT         NOT NULL,   -- CRIPTOGRAFADO pelo Laravel
              CalendarId    VARCHAR(255) NOT NULL DEFAULT 'primary',
              EmailGoogle   VARCHAR(120) NULL,
              ConectadoEm   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
              CONSTRAINT pk_integracao_google PRIMARY KEY (CodUsuario),
              CONSTRAINT fk_integracao_usuario FOREIGN KEY (CodUsuario) REFERENCES usuario (Codigo) ON DELETE CASCADE
            ) ENGINE = InnoDB
        SQL);

        DB::statement(<<<'SQL'
            CREATE TABLE consentimento (
              Codigo       INT          NOT NULL AUTO_INCREMENT,
              CPFpaciente  CHAR(11)     NOT NULL,
              Tipo         VARCHAR(30)  NOT NULL,     -- 'privacidade', 'termos'
              Versao       VARCHAR(20)  NOT NULL,     -- versão do texto aceito
              AceitoEm     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
              IpHash       CHAR(64)     NULL,         -- SHA-256 do IP: prova sem guardar o IP em claro
              CONSTRAINT pk_consentimento PRIMARY KEY (Codigo),
              CONSTRAINT fk_consentimento_paciente FOREIGN KEY (CPFpaciente) REFERENCES paciente (CPF) ON UPDATE CASCADE ON DELETE CASCADE,
              INDEX ix_consentimento_paciente (CPFpaciente)
            ) ENGINE = InnoDB
        SQL);

        DB::statement(<<<'SQL'
            CREATE TABLE log_auditoria (
              Codigo      BIGINT       NOT NULL AUTO_INCREMENT,
              CodUsuario  INT          NULL,          -- NULL = visitante do site
              Acao        VARCHAR(40)  NOT NULL,      -- login, login_falhou, criou, alterou, excluiu...
              Entidade    VARCHAR(40)  NULL,          -- paciente, atendimento...
              Registro    VARCHAR(64)  NULL,          -- id do registro (Uuid do paciente, nunca o CPF)
              IpHash      CHAR(64)     NULL,
              Quando      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
              CONSTRAINT pk_log_auditoria PRIMARY KEY (Codigo),
              CONSTRAINT fk_log_usuario FOREIGN KEY (CodUsuario) REFERENCES usuario (Codigo) ON DELETE SET NULL,
              INDEX ix_log_quando (Quando)
            ) ENGINE = InnoDB
        SQL);
    }

    public function down(): void
    {
        foreach (['log_auditoria', 'consentimento', 'integracao_google'] as $t) {
            DB::statement("DROP TABLE IF EXISTS {$t}");
        }
    }
};
