using System.Text.Json.Serialization;

namespace LabFlowAPI.Services.IA;

public sealed class ExtracaoIa
{
    [JsonPropertyName("tipo_documento")]
    public string? TipoDocumento { get; set; }

    [JsonPropertyName("numero_documento")]
    public CampoExtraido? NumeroDocumento { get; set; }

    [JsonPropertyName("serie")]
    public CampoExtraido? Serie { get; set; }

    [JsonPropertyName("chave_acesso")]
    public CampoExtraido? ChaveAcesso { get; set; }

    [JsonPropertyName("natureza_operacao")]
    public CampoExtraido? NaturezaOperacao { get; set; }

    [JsonPropertyName("data_emissao")]
    public CampoExtraido? DataEmissao { get; set; }

    [JsonPropertyName("data_saida")]
    public CampoExtraido? DataSaida { get; set; }

    [JsonPropertyName("vigencia")]
    public CampoExtraido? Vigencia { get; set; }

    [JsonPropertyName("protocolo")]
    public CampoExtraido? Protocolo { get; set; }

    [JsonPropertyName("emitente")]
    public ParteDocumento? Emitente { get; set; }

    [JsonPropertyName("contratante")]
    public ParteDocumento? Contratante { get; set; }

    [JsonPropertyName("destinatario")]
    public ParteDocumento? Destinatario { get; set; }

    [JsonPropertyName("transportadora")]
    public ParteDocumento? Transportadora { get; set; }

    [JsonPropertyName("valor_total")]
    public CampoExtraido? ValorTotal { get; set; }

    [JsonPropertyName("valor_produtos")]
    public CampoExtraido? ValorProdutos { get; set; }

    [JsonPropertyName("valor_frete")]
    public CampoExtraido? ValorFrete { get; set; }

    [JsonPropertyName("valor_desconto")]
    public CampoExtraido? ValorDesconto { get; set; }

    [JsonPropertyName("valor_impostos")]
    public CampoExtraido? ValorImpostos { get; set; }

    [JsonPropertyName("outras_despesas")]
    public CampoExtraido? OutrasDespesas { get; set; }

    [JsonPropertyName("informacoes_complementares")]
    public CampoExtraido? InformacoesComplementares { get; set; }

    [JsonPropertyName("itens")]
    public List<ItemDocumento>? Itens { get; set; }

    [JsonPropertyName("campos_solicitados")]
    public List<CampoSolicitado>? CamposSolicitados { get; set; }

    [JsonPropertyName("observacoes")]
    public string? Observacoes { get; set; }

    [JsonPropertyName("nome")]
    public CampoExtraido? Nome { get; set; }

    [JsonPropertyName("cpf")]
    public CampoExtraido? Cpf { get; set; }

    [JsonPropertyName("cnpj")]
    public CampoExtraido? Cnpj { get; set; }
}

public sealed class ParteDocumento
{
    [JsonPropertyName("nome")]
    public CampoExtraido? Nome { get; set; }

    [JsonPropertyName("cpf")]
    public CampoExtraido? Cpf { get; set; }

    [JsonPropertyName("cnpj")]
    public CampoExtraido? Cnpj { get; set; }

    [JsonPropertyName("endereco")]
    public CampoExtraido? Endereco { get; set; }

    [JsonPropertyName("telefone")]
    public CampoExtraido? Telefone { get; set; }

    [JsonPropertyName("inscricao_estadual")]
    public CampoExtraido? InscricaoEstadual { get; set; }
}

public sealed class CampoExtraido
{
    [JsonPropertyName("valor")]
    public string? Valor { get; set; }

    [JsonPropertyName("trecho_origem")]
    public string? TrechoOrigem { get; set; }

    [JsonPropertyName("confianca")]
    public double? Confianca { get; set; }
}

public sealed class CampoSolicitado
{
    [JsonPropertyName("rotulo")]
    public string? Rotulo { get; set; }

    [JsonPropertyName("valor")]
    public string? Valor { get; set; }

    [JsonPropertyName("trecho_origem")]
    public string? TrechoOrigem { get; set; }

    [JsonPropertyName("confianca")]
    public double? Confianca { get; set; }
}

public sealed class ItemDocumento
{
    [JsonPropertyName("codigo")]
    public string? Codigo { get; set; }

    [JsonPropertyName("descricao")]
    public string? Descricao { get; set; }

    [JsonPropertyName("ncm")]
    public string? Ncm { get; set; }

    [JsonPropertyName("cfop")]
    public string? Cfop { get; set; }

    [JsonPropertyName("unidade")]
    public string? Unidade { get; set; }

    [JsonPropertyName("quantidade")]
    public string? Quantidade { get; set; }

    [JsonPropertyName("valor_unitario")]
    public string? ValorUnitario { get; set; }

    [JsonPropertyName("valor_total")]
    public string? ValorTotal { get; set; }
}