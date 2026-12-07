using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LabFlowAPI.Migrations
{
    /// <inheritdoc />
    public partial class CriarAtendimentos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Atendimentos",
                columns: table => new
                {
                    IdAtendimento = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Protocolo = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    Assunto = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                    Categoria = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    Tipo = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    Prioridade = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false),
                    Documento = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: true),
                    Descricao = table.Column<string>(type: "nvarchar(4000)", maxLength: 4000, nullable: false),
                    Solicitante = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    Email = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: true),
                    Responsavel = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: true),
                    Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    CriadoEm = table.Column<DateTime>(type: "datetime2", nullable: false),
                    AtualizadoEm = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Atendimentos", x => x.IdAtendimento);
                });

            migrationBuilder.CreateTable(
                name: "AtendimentoHistoricos",
                columns: table => new
                {
                    IdAtendimentoHistorico = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    IdAtendimento = table.Column<int>(type: "int", nullable: false),
                    Chave = table.Column<string>(type: "nvarchar(60)", maxLength: 60, nullable: false),
                    DataHora = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AtendimentoHistoricos", x => x.IdAtendimentoHistorico);
                    table.ForeignKey(
                        name: "AtendimentoHistorico_Atendimento",
                        column: x => x.IdAtendimento,
                        principalTable: "Atendimentos",
                        principalColumn: "IdAtendimento",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AtendimentoHistoricos_IdAtendimento",
                table: "AtendimentoHistoricos",
                column: "IdAtendimento");

            migrationBuilder.CreateIndex(
                name: "IX_Atendimentos_CriadoEm",
                table: "Atendimentos",
                column: "CriadoEm");

            migrationBuilder.CreateIndex(
                name: "IX_Atendimentos_Protocolo",
                table: "Atendimentos",
                column: "Protocolo",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AtendimentoHistoricos");

            migrationBuilder.DropTable(
                name: "Atendimentos");
        }
    }
}
