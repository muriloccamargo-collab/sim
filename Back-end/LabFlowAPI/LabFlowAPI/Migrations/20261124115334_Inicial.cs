using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LabFlowAPI.Migrations
{
    /// <inheritdoc />
    public partial class Inicial : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Usuario",
                columns: table => new
                {
                    IdUsuario = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Nome = table.Column<string>(type: "varchar(250)", unicode: false, maxLength: 250, nullable: false),
                    Email = table.Column<string>(type: "varchar(250)", unicode: false, maxLength: 250, nullable: false),
                    Senha = table.Column<string>(type: "varchar(255)", unicode: false, maxLength: 255, nullable: false),
                    Cargo = table.Column<string>(type: "varchar(80)", unicode: false, maxLength: 80, nullable: true),
                    Telefone = table.Column<string>(type: "varchar(20)", unicode: false, maxLength: 20, nullable: true),
                    Perfil_Acesso = table.Column<string>(type: "varchar(30)", unicode: false, maxLength: 30, nullable: false, defaultValue: "Funcionario"),
                    Provedor_Login = table.Column<string>(type: "varchar(30)", unicode: false, maxLength: 30, nullable: false, defaultValue: "Local"),
                    Ativo = table.Column<bool>(type: "bit", nullable: false, defaultValue: true),
                    Data_Criacao = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(sysdatetime())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Usuario__5B65BF97E103B34F", x => x.IdUsuario);
                });

            migrationBuilder.CreateTable(
                name: "Documento",
                columns: table => new
                {
                    IdDocumento = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    IdUsuario = table.Column<int>(type: "int", nullable: false),
                    Nome_Arquivo = table.Column<string>(type: "varchar(255)", unicode: false, maxLength: 255, nullable: false),
                    Tipo_Documento = table.Column<string>(type: "varchar(80)", unicode: false, maxLength: 80, nullable: true),
                    Formato = table.Column<string>(type: "varchar(10)", unicode: false, maxLength: 10, nullable: false),
                    Caminho_Arquivo = table.Column<string>(type: "varchar(500)", unicode: false, maxLength: 500, nullable: false),
                    Data_Envio = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(sysdatetime())"),
                    Status_Arquivo = table.Column<string>(type: "varchar(30)", unicode: false, maxLength: 30, nullable: false, defaultValue: "Processando"),
                    Nivel_Confianca = table.Column<decimal>(type: "decimal(5,2)", nullable: true),
                    TamanhoBytes = table.Column<long>(type: "bigint", nullable: true),
                    HashArquivo = table.Column<string>(type: "varchar(64)", unicode: false, maxLength: 64, nullable: true),
                    Excluido = table.Column<bool>(type: "bit", nullable: false, defaultValue: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Document__E520734716E9D2E1", x => x.IdDocumento);
                    table.ForeignKey(
                        name: "Documento_Usuario",
                        column: x => x.IdUsuario,
                        principalTable: "Usuario",
                        principalColumn: "IdUsuario");
                });

            migrationBuilder.CreateTable(
                name: "Extracao",
                columns: table => new
                {
                    IdExtracao = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    IdDocumento = table.Column<int>(type: "int", nullable: false),
                    Tecnologia = table.Column<string>(type: "varchar(100)", unicode: false, maxLength: 100, nullable: false),
                    Texto_Extraido = table.Column<string>(type: "varchar(max)", unicode: false, nullable: true),
                    Dados_Estruturados = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Nivel_Confianca = table.Column<decimal>(type: "decimal(5,2)", nullable: true),
                    Data_Extracao = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(sysdatetime())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Extracao__889E262CA6D6D6F8", x => x.IdExtracao);
                    table.ForeignKey(
                        name: "Extracao_Documento",
                        column: x => x.IdDocumento,
                        principalTable: "Documento",
                        principalColumn: "IdDocumento");
                });

            migrationBuilder.CreateTable(
                name: "Historico",
                columns: table => new
                {
                    IdHistorico = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    IdDocumento = table.Column<int>(type: "int", nullable: false),
                    IdUsuario = table.Column<int>(type: "int", nullable: true),
                    Acao = table.Column<string>(type: "varchar(100)", unicode: false, maxLength: 100, nullable: false),
                    Detalhes = table.Column<string>(type: "varchar(max)", unicode: false, nullable: true),
                    Data_hora = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(sysdatetime())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Historic__9CC7EBF3421C3F33", x => x.IdHistorico);
                    table.ForeignKey(
                        name: "Historico_Documento",
                        column: x => x.IdDocumento,
                        principalTable: "Documento",
                        principalColumn: "IdDocumento");
                    table.ForeignKey(
                        name: "Historico_Usuario",
                        column: x => x.IdUsuario,
                        principalTable: "Usuario",
                        principalColumn: "IdUsuario");
                });

            migrationBuilder.CreateTable(
                name: "Integracao",
                columns: table => new
                {
                    IdIntegracao = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    IdExtracao = table.Column<int>(type: "int", nullable: false),
                    Sistema_Destino = table.Column<string>(type: "varchar(100)", unicode: false, maxLength: 100, nullable: false),
                    Status_Arquivo = table.Column<string>(type: "varchar(30)", unicode: false, maxLength: 30, nullable: false, defaultValue: "Pendente"),
                    Mensagem_Retorno = table.Column<string>(type: "varchar(max)", unicode: false, nullable: true),
                    Data_Envio = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Integrac__E2B86378BAE6C253", x => x.IdIntegracao);
                    table.ForeignKey(
                        name: "Integracao_Extracao",
                        column: x => x.IdExtracao,
                        principalTable: "Extracao",
                        principalColumn: "IdExtracao");
                });

            migrationBuilder.CreateTable(
                name: "Validacao",
                columns: table => new
                {
                    IdValidacao = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    IdExtracao = table.Column<int>(type: "int", nullable: false),
                    IdRevisor = table.Column<int>(type: "int", nullable: true),
                    Resultado = table.Column<string>(type: "varchar(40)", unicode: false, maxLength: 40, nullable: false),
                    Observacoes = table.Column<string>(type: "varchar(max)", unicode: false, nullable: true),
                    Dados_Corrigidos = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Data_Validacao = table.Column<DateTime>(type: "datetime2", nullable: false, defaultValueSql: "(sysdatetime())")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK__Validaca__9DFC1D2C22486ECF", x => x.IdValidacao);
                    table.ForeignKey(
                        name: "FK_Validacao_Revisor",
                        column: x => x.IdRevisor,
                        principalTable: "Usuario",
                        principalColumn: "IdUsuario");
                    table.ForeignKey(
                        name: "_Validacao_Extracao",
                        column: x => x.IdExtracao,
                        principalTable: "Extracao",
                        principalColumn: "IdExtracao");
                });

            migrationBuilder.CreateIndex(
                name: "IX_Documento_IdUsuario",
                table: "Documento",
                column: "IdUsuario");

            migrationBuilder.CreateIndex(
                name: "IX_Extracao_IdDocumento",
                table: "Extracao",
                column: "IdDocumento");

            migrationBuilder.CreateIndex(
                name: "IX_Historico_IdDocumento",
                table: "Historico",
                column: "IdDocumento");

            migrationBuilder.CreateIndex(
                name: "IX_Historico_IdUsuario",
                table: "Historico",
                column: "IdUsuario");

            migrationBuilder.CreateIndex(
                name: "IX_Integracao_IdExtracao",
                table: "Integracao",
                column: "IdExtracao");

            migrationBuilder.CreateIndex(
                name: "UQ__Usuario__A9D1053430E05357",
                table: "Usuario",
                column: "Email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Validacao_IdExtracao",
                table: "Validacao",
                column: "IdExtracao");

            migrationBuilder.CreateIndex(
                name: "IX_Validacao_IdRevisor",
                table: "Validacao",
                column: "IdRevisor");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Historico");

            migrationBuilder.DropTable(
                name: "Integracao");

            migrationBuilder.DropTable(
                name: "Validacao");

            migrationBuilder.DropTable(
                name: "Extracao");

            migrationBuilder.DropTable(
                name: "Documento");

            migrationBuilder.DropTable(
                name: "Usuario");
        }
    }
}
