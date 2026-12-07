
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using Microsoft.EntityFrameworkCore;

namespace LabFlowAPI.Models;

[Table("Integracao")]
public partial class Integracao
{
    [Key]
    public int IdIntegracao { get; set; }

    public int IdExtracao { get; set; }

    [Column("Sistema_Destino")]
    [StringLength(100)]
    [Unicode(false)]
    public string SistemaDestino { get; set; } = "LabFlow";

    [Column("Status_Arquivo")]
    [StringLength(30)]
    [Unicode(false)]
    public string StatusDocumento { get; set; } = "Pendente";

    [Column("Mensagem_Retorno")]
    [Unicode(false)]
    public string? MensagemRetorno { get; set; }

    [Column("Data_Envio")]
    public DateTime? DataEnvio { get; set; }

    [StringLength(250)]
    public string? NomeEmpresa { get; set; }

    [StringLength(18)]
    [Unicode(false)]
    public string? Cnpj { get; set; }

    [StringLength(300)]
    public string? ChaveEmpresa { get; set; }

    [Column(TypeName = "varbinary(max)")]
    public byte[]? Logo { get; set; }

    [ForeignKey(nameof(IdExtracao))]
    [InverseProperty(nameof(Extracao.Integracaos))]
    public virtual Extracao IdExtracaoNavigation { get; set; } = null!;
}
