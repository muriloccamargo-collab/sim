using System.Globalization;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using LabFlowAPI.Services.IA;
using LabFlowAPI.Utils;

namespace LabFlowAPI.Services.Processamento;

public sealed class ConferenciaExtracao
{
    public string JsonFinal { get; init; } = "{}";
    public decimal NivelConfianca { get; init; }
    public List<string> CamposRejeitados { get; init; } = [];
    public bool PrecisaRevisaoHumana => CamposRejeitados.Count > 0 || NivelConfianca < LimiteConfianca;
    public const decimal LimiteConfianca = 90m;
}

public interface IConferenciaExtracao
{
    ConferenciaExtracao Conferir(ExtracaoIa extracao, string textoDocumento);
}

public static class ChaveNfe
{
    private static readonly string[] ModelosValidos = ["55", "65", "57", "67"];

    public sealed record Dados(string Chave, string Cnpj, string Modelo, string Serie, string Numero);

    public static Dados? Extrair(string texto)
    {
        if (string.IsNullOrWhiteSpace(texto))
            return null;

        foreach (Match m in Regex.Matches(texto, @"(?:\d[ \t]?){44}"))
        {
            var chave = Regex.Replace(m.Value, @"\D", "");

            if (chave.Length != 44)
                continue;

            var modelo = chave[20..22];

            if (!ModelosValidos.Contains(modelo))
                continue;

            return new Dados(
                chave,
                chave[6..20],
                modelo,
                int.Parse(chave[22..25]).ToString(CultureInfo.InvariantCulture),
                int.Parse(chave[25..34]).ToString(CultureInfo.InvariantCulture));
        }

        return null;
    }
}

public class ConferenciaExtracaoService : IConferenciaExtracao
{
    public ConferenciaExtracao Conferir(ExtracaoIa extracao, string textoDocumento)
    {
        var rejeitados = new List<string>();
        var confiancas = new List<double>();
        var texto = textoDocumento ?? string.Empty;

        var json = new JsonObject
        {
            ["tipo_documento"] = extracao.TipoDocumento,
            ["observacoes"] = extracao.Observacoes
        };

        json["numero_documento"] = ConferirCampo("numero_documento", extracao.NumeroDocumento, texto, rejeitados, confiancas);
        json["serie"] = ConferirCampo("serie", extracao.Serie, texto, rejeitados, confiancas);
        json["chave_acesso"] = ConferirCampo("chave_acesso", extracao.ChaveAcesso, texto, rejeitados, confiancas, "tolerante");
        json["natureza_operacao"] = ConferirCampo("natureza_operacao", extracao.NaturezaOperacao, texto, rejeitados, confiancas, "tolerante");
        json["data_emissao"] = ConferirCampo("data_emissao", extracao.DataEmissao, texto, rejeitados, confiancas);
        json["data_saida"] = ConferirCampo("data_saida", extracao.DataSaida, texto, rejeitados, confiancas);
        json["vigencia"] = ConferirCampo("vigencia", extracao.Vigencia, texto, rejeitados, confiancas, "tolerante");
        json["protocolo"] = ConferirCampo("protocolo", extracao.Protocolo, texto, rejeitados, confiancas);

        json["emitente"] = ConferirParte("emitente", extracao.Emitente, texto, rejeitados, confiancas);
        json["contratante"] = ConferirParte("contratante", extracao.Contratante, texto, rejeitados, confiancas);
        json["destinatario"] = ConferirParte("destinatario", extracao.Destinatario, texto, rejeitados, confiancas);
        json["transportadora"] = ConferirParte("transportadora", extracao.Transportadora, texto, rejeitados, confiancas);

        json["valor_total"] = ConferirCampo("valor_total", extracao.ValorTotal, texto, rejeitados, confiancas, "monetario");
        json["valor_produtos"] = ConferirCampo("valor_produtos", extracao.ValorProdutos, texto, rejeitados, confiancas, "monetario");
        json["valor_frete"] = ConferirCampo("valor_frete", extracao.ValorFrete, texto, rejeitados, confiancas, "monetario");
        json["valor_desconto"] = ConferirCampo("valor_desconto", extracao.ValorDesconto, texto, rejeitados, confiancas, "monetario");
        json["valor_impostos"] = ConferirCampo("valor_impostos", extracao.ValorImpostos, texto, rejeitados, confiancas, "impostos");
        json["outras_despesas"] = ConferirCampo("outras_despesas", extracao.OutrasDespesas, texto, rejeitados, confiancas, "monetario");
        json["informacoes_complementares"] = ConferirCampo("informacoes_complementares", extracao.InformacoesComplementares, texto, rejeitados, confiancas, "tolerante");

        json["itens"] = ConferirItens(extracao.Itens, texto, rejeitados, confiancas);

        json["campos_solicitados"] = ConferirSolicitados(extracao.CamposSolicitados, texto, rejeitados, confiancas);

        json["nome"] = ConferirCampo("nome", extracao.Nome, texto, rejeitados, confiancas);
        json["cpf"] = ConferirCampo("cpf", extracao.Cpf, texto, rejeitados, confiancas, "cpf");
        json["cnpj"] = ConferirCampo("cnpj", extracao.Cnpj, texto, rejeitados, confiancas, "cnpj");

        var chave = ChaveNfe.Extrair(texto);

        if (chave is not null)
        {
            json["chave_acesso"] = CampoDaChave(chave.Chave);
            json["serie"] = CampoDaChave(chave.Serie);
            json["numero_documento"] = CampoDaChave(chave.Numero);

            rejeitados.RemoveAll(r => r is "chave_acesso" or "serie" or "numero_documento");
        }

        return new ConferenciaExtracao
        {
            JsonFinal = json.ToJsonString(new JsonSerializerOptions { WriteIndented = false }),
            NivelConfianca = CalcularConfianca(confiancas),
            CamposRejeitados = rejeitados
        };
    }

    private static JsonObject CampoDaChave(string valor)
    {
        return new JsonObject
        {
            ["valor"] = valor,
            ["valor_normalizado"] = valor,
            ["trecho_origem"] = "chave de acesso",
            ["confianca"] = 0.95,
            ["conferido"] = true
        };
    }

    private static JsonNode? ConferirSolicitados(
        List<CampoSolicitado>? solicitados,
        string texto,
        List<string> rejeitados,
        List<double> confiancas)
    {
        if (solicitados is null)
            return null;

        var resultado = new JsonArray();

        foreach (var solicitado in solicitados)
        {
            var rotulo = solicitado.Rotulo?.Trim();

            if (string.IsNullOrWhiteSpace(rotulo))
                continue;

            var campo = new CampoExtraido
            {
                Valor = solicitado.Valor,
                TrechoOrigem = solicitado.TrechoOrigem,
                Confianca = solicitado.Confianca
            };

            var conferido = ConferirCampo(
                $"campos_solicitados[{rotulo}]",
                campo,
                texto,
                rejeitados,
                confiancas,
                "tolerante") as JsonObject;

            if (conferido is null)
            {
                resultado.Add(new JsonObject
                {
                    ["rotulo"] = rotulo,
                    ["valor"] = null,
                    ["valor_normalizado"] = null,
                    ["trecho_origem"] = null,
                    ["confianca"] = null,
                    ["conferido"] = false,
                    ["encontrado"] = false
                });

                continue;
            }

            conferido.Insert(0, "rotulo", rotulo);
            conferido["encontrado"] = true;
            resultado.Add(conferido);
        }

        return resultado;
    }

    private static JsonNode? ConferirItens(
        List<ItemDocumento>? itens,
        string texto,
        List<string> rejeitados,
        List<double> confiancas)
    {
        if (itens is null)
            return null;

        var textoComparacao = NormalizarComparacao(texto);
        var resultado = new JsonArray();

        for (var i = 0; i < itens.Count; i++)
        {
            var item = itens[i];
            var descricao = NormalizarComparacao(item.Descricao ?? "");
            var codigo = NormalizarComparacao(item.Codigo ?? "");

            var aprovado =
                ValorPresente(descricao, textoComparacao, true) &&
                (string.IsNullOrWhiteSpace(codigo) || textoComparacao.Contains(codigo, StringComparison.Ordinal));

            if (!aprovado)
                AdicionarRejeitado($"itens[{i}]", rejeitados);

            confiancas.Add(aprovado ? 0.9 : 0.4);

            var no = JsonSerializer.SerializeToNode(item) as JsonObject ?? new JsonObject();
            no["conferido"] = aprovado;
            resultado.Add(no);
        }

        return resultado;
    }

    private static JsonNode? ConferirParte(
        string grupo,
        ParteDocumento? parte,
        string texto,
        List<string> rejeitados,
        List<double> confiancas)
    {
        if (parte is null)
            return null;

        return new JsonObject
        {
            ["nome"] = ConferirCampo($"{grupo}.nome", parte.Nome, texto, rejeitados, confiancas),
            ["cpf"] = ConferirCampo($"{grupo}.cpf", parte.Cpf, texto, rejeitados, confiancas, "cpf"),
            ["cnpj"] = ConferirCampo($"{grupo}.cnpj", parte.Cnpj, texto, rejeitados, confiancas, "cnpj"),
            ["endereco"] = ConferirCampo($"{grupo}.endereco", parte.Endereco, texto, rejeitados, confiancas),
            ["telefone"] = ConferirCampo($"{grupo}.telefone", parte.Telefone, texto, rejeitados, confiancas),
            ["inscricao_estadual"] = ConferirCampo($"{grupo}.inscricao_estadual", parte.InscricaoEstadual, texto, rejeitados, confiancas)
        };
    }

    private static JsonNode? ConferirCampo(
        string nome,
        CampoExtraido? campo,
        string textoDocumento,
        List<string> rejeitados,
        List<double> confiancas,
        string tipo = "")
    {
        if (campo is null || string.IsNullOrWhiteSpace(campo.Valor))
            return null;

        var valor = campo.Valor.Trim();
        var trecho = campo.TrechoOrigem?.Trim();
        var textoComparacao = NormalizarComparacao(textoDocumento);
        var valorComparacao = NormalizarComparacao(valor);
        var trechoComparacao = NormalizarComparacao(trecho ?? "");

        var tolerante =
            tipo == "impostos" ||
            tipo == "tolerante" ||
            nome.EndsWith(".endereco", StringComparison.Ordinal);

        var valorNoDocumento = ValorPresente(valorComparacao, textoComparacao, tolerante);
        var valorNoTrecho = ValorPresente(valorComparacao, trechoComparacao, tolerante);

        var evidencia = valorNoDocumento && valorNoTrecho;
        var normalizado = NormalizarCampo(nome, valor, tipo);
        var confiancaIa = Math.Clamp(campo.Confianca ?? 0.5, 0, 1);

        var confiancaFinal = evidencia
            ? (confiancaIa * 0.7) + 0.3
            : confiancaIa * 0.7;

        var validacaoEspecifica = true;

        if (normalizado is null)
        {
            validacaoEspecifica = false;
            confiancaFinal = Math.Min(confiancaFinal, 0.3);
        }

        if (nome == "data_emissao" && !DataTemEvidenciaDeEmissao(trecho, textoDocumento))
        {
            validacaoEspecifica = false;
            confiancaFinal = Math.Min(confiancaFinal, 0.4);
        }

        if ((tipo == "monetario" || tipo == "impostos") &&
            !ValorTemEvidenciaDeCampo(nome, trecho, textoDocumento))
        {
            validacaoEspecifica = false;
            confiancaFinal = Math.Min(confiancaFinal, 0.4);
        }

        var aprovado = evidencia && validacaoEspecifica && normalizado is not null;

        if (!aprovado)
        {
            confiancaFinal = Math.Min(confiancaFinal, 0.5);
            AdicionarRejeitado(nome, rejeitados);
        }

        confiancas.Add(confiancaFinal);

        return new JsonObject
        {
            ["valor"] = valor,
            ["valor_normalizado"] = normalizado,
            ["trecho_origem"] = trecho,
            ["confianca"] = Math.Round(confiancaFinal, 2),
            ["conferido"] = aprovado
        };
    }

    private static bool ValorPresente(string valor, string texto, bool tolerante)
    {
        if (string.IsNullOrWhiteSpace(valor))
            return false;

        if (texto.Contains(valor, StringComparison.Ordinal))
            return true;

        if (!tolerante)
            return false;

        var tokens = valor.Split(' ', StringSplitOptions.RemoveEmptyEntries);

        if (tokens.Length == 0)
            return false;

        var existentes = new HashSet<string>(
            texto.Split(' ', StringSplitOptions.RemoveEmptyEntries),
            StringComparer.Ordinal);

        return tokens.Count(existentes.Contains) >= Math.Ceiling(tokens.Length * 0.85);
    }

    private static string? NormalizarCampo(string nome, string valor, string tipo)
    {
        if (tipo == "cpf" || nome.EndsWith(".cpf", StringComparison.Ordinal) || nome == "cpf")
            return ValidadorDocumentos.FormatarCpf(valor);

        if (tipo == "cnpj" || nome.EndsWith(".cnpj", StringComparison.Ordinal) || nome == "cnpj")
            return FormatarCnpjTolerante(valor);

        if (nome == "data_emissao")
            return NormalizarData(valor);

        if (tipo == "monetario")
            return NormalizarValorMonetario(valor);

        if (tipo == "impostos")
            return NormalizarImpostos(valor);

        return valor;
    }

    private static string? FormatarCnpjTolerante(string valor)
    {
        var digitos = Regex.Replace(valor, @"\D", "");

        if (digitos.Length != 14)
            return null;

        return Regex.Replace(
            digitos,
            @"(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})",
            "$1.$2.$3/$4-$5");
    }

    private static string? NormalizarData(string valor)
    {
        var formatos = new[]
        {
            "dd/MM/yyyy",
            "d/M/yyyy",
            "yyyy-MM-dd",
            "dd-MM-yyyy"
        };

        if (DateTime.TryParseExact(
            valor.Trim(),
            formatos,
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out var data))
            return data.ToString("dd/MM/yyyy");

        return null;
    }

    private static string? NormalizarValorMonetario(string valor)
    {
        if (valor.Contains(':'))
            return null;

        var limpo = Regex.Replace(valor, @"[^\d,.-]", "").Replace(" ", "");

        if (string.IsNullOrWhiteSpace(limpo))
            return null;

        if (limpo.Contains(','))
        {
            if (!Regex.IsMatch(limpo, @"^-?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}$"))
                return null;

            limpo = limpo.Replace(".", "").Replace(",", ".");
        }
        else if (limpo.Contains('.'))
        {
            if (!Regex.IsMatch(limpo, @"^-?\d{1,3}(?:\.\d{3})+$"))
                return null;

            limpo = limpo.Replace(".", "");
        }
        else if (!Regex.IsMatch(limpo, @"^-?\d+$"))
        {
            return null;
        }

        if (decimal.TryParse(limpo, NumberStyles.Number, CultureInfo.InvariantCulture, out var numero))
            return numero.ToString("N2", CultureInfo.GetCultureInfo("pt-BR"));

        return null;
    }

    private static string? NormalizarImpostos(string valor)
    {
        if (string.IsNullOrWhiteSpace(valor))
            return null;

        var normalizado = NormalizarComparacao(valor);

        if (!normalizado.Contains("icms") &&
            !normalizado.Contains("ipi") &&
            !normalizado.Contains("imposto") &&
            !normalizado.Contains("iss"))
            return null;

        var valores = Regex.Matches(valor, @"-?\d{1,3}(?:\.\d{3})*,\d{2}|-?\d+,\d{2}")
            .Select(m => m.Value)
            .ToList();

        if (valores.Count == 0)
            return null;

        var resultado = new List<string>();

        foreach (var item in valores)
        {
            var numero = NormalizarValorMonetario(item);

            if (numero is not null)
                resultado.Add(numero);
        }

        return resultado.Count == 0 ? null : string.Join("; ", resultado);
    }

    private static bool DataTemEvidenciaDeEmissao(string? trecho, string textoDocumento)
    {
        var trechoNormalizado = NormalizarComparacao(trecho ?? "");
        var documentoNormalizado = NormalizarComparacao(textoDocumento);

        var rotulos = new[]
        {
            "data de emissao",
            "data da emissao",
            "data emissao",
            "emissao"
        };

        return rotulos.Any(rotulo =>
            trechoNormalizado.Contains(rotulo, StringComparison.Ordinal) ||
            documentoNormalizado.Contains(rotulo, StringComparison.Ordinal));
    }

    private static bool ValorTemEvidenciaDeCampo(string nome, string? trecho, string textoDocumento)
    {
        var trechoNormalizado = NormalizarComparacao(trecho ?? "");
        var documentoNormalizado = NormalizarComparacao(textoDocumento);

        var rotulos = nome switch
        {
            "valor_total" => new[]
            {
                "valor total da nota",
                "valor total",
                "total da nota",
                "total da nf",
                "valor da nota"
            },
            "valor_produtos" => new[]
            {
                "valor total dos produtos",
                "valor dos produtos",
                "valor produtos",
                "total dos produtos",
                "total produtos"
            },
            "valor_frete" => new[]
            {
                "valor do frete",
                "valor frete"
            },
            "valor_desconto" => new[]
            {
                "valor do desconto",
                "valor desconto",
                "desconto"
            },
            "valor_impostos" => new[]
            {
                "valor do icms",
                "valor do icms st",
                "valor do ipi",
                "valor dos impostos",
                "valor impostos",
                "icms",
                "ipi",
                "impostos"
            },
            "outras_despesas" => new[]
            {
                "outras despesas",
                "despesas adicionais",
                "despesas acessorias"
            },
            _ => Array.Empty<string>()
        };

        return rotulos.Any(rotulo =>
            trechoNormalizado.Contains(rotulo, StringComparison.Ordinal) &&
            documentoNormalizado.Contains(rotulo, StringComparison.Ordinal));
    }

    private static void AdicionarRejeitado(string nome, List<string> rejeitados)
    {
        if (!rejeitados.Contains(nome))
            rejeitados.Add(nome);
    }

    private static decimal CalcularConfianca(List<double> confiancas)
    {
        if (confiancas.Count == 0)
            return 0m;

        var media = confiancas.Average() * 100;
        return Math.Round((decimal)Math.Clamp(media, 0, 100), 2);
    }

    private static string NormalizarComparacao(string texto)
    {
        if (string.IsNullOrWhiteSpace(texto))
            return string.Empty;

        var semAcentos = new string(
            texto.Normalize(NormalizationForm.FormD)
                .Where(c => CharUnicodeInfo.GetUnicodeCategory(c) != UnicodeCategory.NonSpacingMark)
                .ToArray());

        return Regex.Replace(
            semAcentos.ToLowerInvariant(),
            @"[^\p{L}\p{N}]+",
            " ").Trim();
    }
}