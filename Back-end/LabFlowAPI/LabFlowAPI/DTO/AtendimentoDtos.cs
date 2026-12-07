using LabFlowAPI.Models;

namespace LabFlowAPI.DTO;

public class CriarAtendimentoDTO
{
    public string? Protocolo { get; set; }
    public string? Assunto { get; set; }
    public string? Categoria { get; set; }
    public string? Prioridade { get; set; }
    public string? Documento { get; set; }
    public string? Descricao { get; set; }
    public string? Solicitante { get; set; }
    public string? Email { get; set; }
    public string? Responsavel { get; set; }
}

public class AtualizarStatusAtendimentoDTO
{
    public string? Status { get; set; }
}

public record AtendimentoHistoricoDTO(string Chave, DateTime Data);

public record AtendimentoResponseDTO(
    int Id,
    string Protocolo,
    string Assunto,
    string Categoria,
    string Tipo,
    string Prioridade,
    string? Documento,
    string Descricao,
    string Solicitante,
    string? Email,
    string? Responsavel,
    string Status,
    DateTime CriadoEm,
    DateTime AtualizadoEm,
    List<AtendimentoHistoricoDTO> Historico)
{
    public static AtendimentoResponseDTO De(Atendimento a) => new(
        a.IdAtendimento,
        a.Protocolo,
        a.Assunto,
        a.Categoria,
        a.Tipo,
        a.Prioridade,
        a.Documento,
        a.Descricao,
        a.Solicitante,
        a.Email,
        a.Responsavel,
        a.Status,
        DateTime.SpecifyKind(a.CriadoEm, DateTimeKind.Utc),
        DateTime.SpecifyKind(a.AtualizadoEm, DateTimeKind.Utc),
        a.AtendimentoHistoricos
            .OrderBy(h => h.DataHora)
            .ThenBy(h => h.IdAtendimentoHistorico)
            .Select(h => new AtendimentoHistoricoDTO(h.Chave, DateTime.SpecifyKind(h.DataHora, DateTimeKind.Utc)))
            .ToList());
}