namespace LabFlowAPI.Models;

public partial class Atendimento
{
    public int IdAtendimento { get; set; }

    public string Protocolo { get; set; } = null!;

    public string Assunto { get; set; } = null!;

    public string Categoria { get; set; } = null!;

    public string Tipo { get; set; } = null!;

    public string Prioridade { get; set; } = null!;

    public string? Documento { get; set; }

    public string Descricao { get; set; } = null!;

    public string Solicitante { get; set; } = null!;

    public string? Email { get; set; }

    public string? Responsavel { get; set; }

    public string Status { get; set; } = null!;

    public DateTime CriadoEm { get; set; }

    public DateTime AtualizadoEm { get; set; }

    public virtual ICollection<AtendimentoHistorico> AtendimentoHistoricos { get; set; } = new List<AtendimentoHistorico>();
}