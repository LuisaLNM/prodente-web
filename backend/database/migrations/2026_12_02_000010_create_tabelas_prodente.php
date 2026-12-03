<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * As 5 tabelas do trabalho de Banco de Dados (Dicionário de Dados v3),
 * escritas em SQL puro para ficarem idênticas ao script da disciplina
 * (banco/prodente_com_triggers.sql).
 *
 * Acréscimos para o sistema web estão marcados com  -- [WEB]
 */
return new class extends Migration
{
    public function up(): void
    {
        DB::statement(<<<'SQL'
            CREATE TABLE endereco (
              Codigo   INT          NOT NULL AUTO_INCREMENT,
              Rua      VARCHAR(120) NULL,
              Numero   VARCHAR(10)  NULL,
              Bairro   VARCHAR(60)  NOT NULL,
              Cidade   VARCHAR(80)  NOT NULL,
              UF       CHAR(2)      NOT NULL,
              CEP      CHAR(8)      NULL,
              CONSTRAINT pk_endereco PRIMARY KEY (Codigo),
              CONSTRAINT ck_endereco_uf  CHECK (UF REGEXP '^[A-Z]{2}$'),
              CONSTRAINT ck_endereco_cep CHECK (CEP IS NULL OR CEP REGEXP '^[0-9]{8}$')
            ) ENGINE = InnoDB
        SQL);

        DB::statement(<<<'SQL'
            CREATE TABLE paciente (
              CPF            CHAR(11)     NOT NULL,
              Uuid           CHAR(36)     NOT NULL,           -- [WEB] identificador público usado nas URLs (o CPF nunca vai para a URL)
              Nome           VARCHAR(100) NOT NULL,
              Telefone       VARCHAR(15)  NULL,
              DataNasc       DATE         NULL,
              InfAdicionais  TEXT         NULL,               -- [WEB] guardado CRIPTOGRAFADO pelo Laravel (dado de saúde, LGPD art. 5º II)
              CodEndereco    INT          NULL,
              CriadoEm       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP, -- [WEB]
              CONSTRAINT pk_paciente PRIMARY KEY (CPF),
              CONSTRAINT uq_paciente_uuid UNIQUE (Uuid),
              CONSTRAINT fk_paciente_endereco FOREIGN KEY (CodEndereco) REFERENCES endereco (Codigo),
              CONSTRAINT ck_paciente_cpf      CHECK (CPF REGEXP '^[0-9]{11}$'),
              CONSTRAINT ck_paciente_telefone CHECK (Telefone IS NULL OR Telefone REGEXP '^[0-9]{10,11}$')
            ) ENGINE = InnoDB
        SQL);

        DB::statement(<<<'SQL'
            CREATE TABLE tipo_atendimento (
              Codigo    INT           NOT NULL AUTO_INCREMENT,
              NomeTipo  VARCHAR(60)   NOT NULL,
              Duracao   INT           NOT NULL,
              Descricao VARCHAR(255)  NULL,                   -- [WEB] texto mostrado no site
              Valor     DECIMAL(10,2) NULL,                   -- [WEB] preço de referência
              Ativo     BOOLEAN       NOT NULL DEFAULT TRUE,  -- [WEB] tipo inativo some do site, mas o histórico continua
              CONSTRAINT pk_tipo_atendimento PRIMARY KEY (Codigo),
              CONSTRAINT uq_tipo_nome UNIQUE (NomeTipo),
              CONSTRAINT ck_tipo_duracao CHECK (Duracao > 0 AND MOD(Duracao, 15) = 0),
              CONSTRAINT ck_tipo_valor   CHECK (Valor IS NULL OR Valor >= 0)
            ) ENGINE = InnoDB
        SQL);

        DB::statement(<<<'SQL'
            CREATE TABLE usuario (
              Codigo            INT          NOT NULL AUTO_INCREMENT,
              Nome              VARCHAR(100) NOT NULL,
              Login             VARCHAR(40)  NOT NULL,
              Senha             VARCHAR(255) NOT NULL,                       -- hash Argon2id, nunca texto puro
              Ativo             BOOLEAN      NOT NULL DEFAULT TRUE,
              Perfil            ENUM('Admin','Recepcao') NOT NULL DEFAULT 'Recepcao', -- [WEB] controle de acesso
              Email             VARCHAR(120) NULL,                           -- [WEB] conta Google do admin
              TentativasFalhas  TINYINT UNSIGNED NOT NULL DEFAULT 0,         -- [WEB] contra força bruta
              BloqueadoAte      DATETIME     NULL,                           -- [WEB] bloqueio temporário
              UltimoLogin       DATETIME     NULL,                           -- [WEB]
              CONSTRAINT pk_usuario PRIMARY KEY (Codigo),
              CONSTRAINT uq_usuario_login UNIQUE (Login),
              CONSTRAINT uq_usuario_email UNIQUE (Email)
            ) ENGINE = InnoDB
        SQL);

        DB::statement(<<<'SQL'
            CREATE TABLE atendimento (
              Codigo           INT           NOT NULL AUTO_INCREMENT,
              DataHora         DATETIME      NOT NULL,
              CPFpaciente      CHAR(11)      NOT NULL,
              CodTipo          INT           NOT NULL,
              CodUsuario       INT           NULL,
              Valor            DECIMAL(10,2) NULL,
              MetodoPagamento  VARCHAR(20)   NULL,
              Status           ENUM('Agendado','Concluido','Faltou','Cancelado') NOT NULL DEFAULT 'Agendado',
              Observacoes      TEXT          NULL,          -- [WEB] guardado CRIPTOGRAFADO pelo Laravel
              Origem           ENUM('Site','Clinica') NOT NULL DEFAULT 'Clinica', -- [WEB]
              GoogleEventId    VARCHAR(255)  NULL,          -- [WEB] id do evento no Google Calendar
              CriadoEm         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP, -- [WEB]
              CONSTRAINT pk_atendimento PRIMARY KEY (Codigo),
              CONSTRAINT fk_atendimento_paciente FOREIGN KEY (CPFpaciente) REFERENCES paciente (CPF) ON UPDATE CASCADE,
              CONSTRAINT fk_atendimento_tipo     FOREIGN KEY (CodTipo)     REFERENCES tipo_atendimento (Codigo),
              CONSTRAINT fk_atendimento_usuario  FOREIGN KEY (CodUsuario)  REFERENCES usuario (Codigo),
              CONSTRAINT ck_atendimento_valor    CHECK (Valor IS NULL OR Valor >= 0),
              CONSTRAINT ck_atendimento_metodo   CHECK (MetodoPagamento IS NULL OR MetodoPagamento IN ('Pix','Crédito','Débito','Dinheiro','Convênio')),
              CONSTRAINT ck_atendimento_pagto    CHECK ((Valor IS NULL) = (MetodoPagamento IS NULL)),
              INDEX ix_atendimento_datahora (DataHora),
              INDEX ix_atendimento_paciente (CPFpaciente, DataHora)
            ) ENGINE = InnoDB
        SQL);
    }

    public function down(): void
    {
        foreach (['atendimento', 'usuario', 'tipo_atendimento', 'paciente', 'endereco'] as $t) {
            DB::statement("DROP TABLE IF EXISTS {$t}");
        }
    }
};
