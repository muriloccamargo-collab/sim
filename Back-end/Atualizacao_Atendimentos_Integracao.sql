-- =====================================================================
-- Atualizacao do banco LabFlowDB
--
-- Fecha a diferenca entre o banco criado pelo LabFlowDb.sql (antigo) e o
-- que o codigo da API espera hoje. Sao duas coisas:
--
--   1. As colunas NomeEmpresa, Cnpj, ChaveEmpresa e Logo na tabela
--      Integracao (o GET /api/Integracao devolvia 500 por causa disso).
--   2. As tabelas Atendimentos e AtendimentoHistoricos, que vinham da
--      migration CriarAtendimentos e nunca chegaram neste banco
--      (o GET /api/atendimentos devolvia 500).
--
-- Roda tudo com IF NOT EXISTS: rodar duas vezes nao quebra nada.
-- =====================================================================

USE LabFlowDB;
GO

-- ---------------------------------------------------------------------
-- 1. Colunas da Integracao
-- ---------------------------------------------------------------------

IF COL_LENGTH('dbo.Integracao', 'NomeEmpresa') IS NULL
    ALTER TABLE dbo.Integracao ADD NomeEmpresa NVARCHAR(250) NULL;
GO

IF COL_LENGTH('dbo.Integracao', 'Cnpj') IS NULL
    ALTER TABLE dbo.Integracao ADD Cnpj VARCHAR(18) NULL;
GO

IF COL_LENGTH('dbo.Integracao', 'ChaveEmpresa') IS NULL
    ALTER TABLE dbo.Integracao ADD ChaveEmpresa NVARCHAR(300) NULL;
GO

IF COL_LENGTH('dbo.Integracao', 'Logo') IS NULL
    ALTER TABLE dbo.Integracao ADD Logo VARBINARY(MAX) NULL;
GO

-- ---------------------------------------------------------------------
-- 2. Tabelas de atendimento
-- ---------------------------------------------------------------------

IF OBJECT_ID('dbo.Atendimentos', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Atendimentos
    (
        IdAtendimento INT IDENTITY(1,1) NOT NULL,
        Protocolo     NVARCHAR(30)  NOT NULL,
        Assunto       NVARCHAR(200) NOT NULL,
        Categoria     NVARCHAR(20)  NOT NULL,
        Tipo          NVARCHAR(30)  NOT NULL,
        Prioridade    NVARCHAR(10)  NOT NULL,
        Documento     NVARCHAR(255) NULL,
        Descricao     NVARCHAR(4000) NOT NULL,
        Solicitante   NVARCHAR(150) NOT NULL,
        Email         NVARCHAR(150) NULL,
        Responsavel   NVARCHAR(150) NULL,
        Status        NVARCHAR(20)  NOT NULL,
        CriadoEm      DATETIME2     NOT NULL,
        AtualizadoEm  DATETIME2     NOT NULL,
        CONSTRAINT PK_Atendimentos PRIMARY KEY (IdAtendimento)
    );

    CREATE INDEX IX_Atendimentos_CriadoEm ON dbo.Atendimentos (CriadoEm);
    CREATE INDEX IX_Atendimentos_Protocolo ON dbo.Atendimentos (Protocolo);
END;
GO

IF OBJECT_ID('dbo.AtendimentoHistoricos', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.AtendimentoHistoricos
    (
        IdAtendimentoHistorico INT IDENTITY(1,1) NOT NULL,
        IdAtendimento          INT          NOT NULL,
        Chave                  NVARCHAR(60) NOT NULL,
        DataHora               DATETIME2    NOT NULL,
        CONSTRAINT PK_AtendimentoHistoricos PRIMARY KEY (IdAtendimentoHistorico),
        CONSTRAINT FK_AtendimentoHistoricos_Atendimentos
            FOREIGN KEY (IdAtendimento)
            REFERENCES dbo.Atendimentos (IdAtendimento)
            ON DELETE CASCADE
    );

    CREATE INDEX IX_AtendimentoHistoricos_IdAtendimento
        ON dbo.AtendimentoHistoricos (IdAtendimento);
END;
GO

-- ---------------------------------------------------------------------
-- 3. Conferencia
-- ---------------------------------------------------------------------

SELECT 'Integracao' AS Tabela, name AS Coluna
FROM sys.columns
WHERE object_id = OBJECT_ID('dbo.Integracao')
  AND name IN ('NomeEmpresa', 'Cnpj', 'ChaveEmpresa', 'Logo')
ORDER BY name;

SELECT name AS TabelaCriada
FROM sys.tables
WHERE name IN ('Atendimentos', 'AtendimentoHistoricos')
ORDER BY name;
GO
