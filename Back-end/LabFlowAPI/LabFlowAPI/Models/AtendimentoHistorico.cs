namespace LabFlowAPI.Models;

public partial class AtendimentoHistorico
{
    public int IdAtendimentoHistorico { get; set; }

    public int IdAtendimento { get; set; }

    public string Chave { get; set; } = null!;

    public DateTime DataHora { get; set; }

    public virtual Atendimento IdAtendimentoNavigation { get; set; } = null!;
}