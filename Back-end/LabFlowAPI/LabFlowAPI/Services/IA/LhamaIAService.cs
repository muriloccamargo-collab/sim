using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace LabFlowAPI.Services.IA;

public class LhamaIaService : ILhamaIa
{
    private const string NomeSchema = "extracao_documento";
    private const int LimiteTokensPadrao = 8192;
    private const int LimiteTokensMinimo = 1024;
    private const int LimiteTokensMaximo = 16384;
    private const int EsperaMaximaSegundos = 10;
    private const int MaximoCamposSolicitados = 50;
    private const int TamanhoMaximoRotulo = 100;

    private readonly HttpClient _http;
    private readonly IConfiguration _configuration;
    private readonly ILogger<LhamaIaService> _log;

    public LhamaIaService(HttpClient http, IConfiguration configuration, ILogger<LhamaIaService> log)
    {
        _http = http;
        _configuration = configuration;
        _log = log;
    }

    public async Task<(ExtracaoIa Extracao, string Provedor)> ExtrairAsync(
        string textoDocumento,
        string? tipoDocumento,
        IEnumerable<ExemploFewShot> exemplos,
        CancellationToken cancellationToken = default,
        IReadOnlyList<string>? camposSolicitados = null)
    {
        if (string.IsNullOrWhiteSpace(textoDocumento))
            throw new ArgumentException("O texto do documento está vazio.", nameof(textoDocumento));

        textoDocumento = Regex.Replace(textoDocumento, @"(\s*\n){2,}", "\n").Trim();

        var pedidos = NormalizarCamposSolicitados(camposSolicitados);

        try
        {
            var extracao = await ChamarProvedorAsync(textoDocumento, tipoDocumento, exemplos, pedidos, cancellationToken);
            return (extracao, "groq");
        }
        catch (Exception erro) when (erro is not OperationCanceledException)
        {
            _log.LogError(erro, "Falha na extração utilizando a Groq.");
            throw new InvalidOperationException($"A Groq não conseguiu extrair o documento: {erro.Message}", erro);
        }
    }

    private static IReadOnlyList<string> NormalizarCamposSolicitados(IReadOnlyList<string>? campos)
    {
        if (campos is null || campos.Count == 0)
            return Array.Empty<string>();

        return campos
            .Where(c => !string.IsNullOrWhiteSpace(c))
            .Select(c => Truncar(c.Trim(), TamanhoMaximoRotulo))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Take(MaximoCamposSolicitados)
            .ToArray();
    }

    private async Task<ExtracaoIa> ChamarProvedorAsync(
        string textoDocumento,
        string? tipoDocumento,
        IEnumerable<ExemploFewShot> exemplos,
        IReadOnlyList<string> camposSolicitados,
        CancellationToken cancellationToken)
    {
        var baseUrl = _configuration["IA:Groq:BaseUrl"]
            ?? throw new InvalidOperationException("IA:Groq:BaseUrl não configurado.");

        var modelo = _configuration["IA:Groq:Model"]
            ?? throw new InvalidOperationException("IA:Groq:Model não configurado.");

        var apiKey = _configuration["IA:Groq:ApiKey"];

        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("IA:Groq:ApiKey não configurada. Coloque IA__Groq__ApiKey=gsk_... no arquivo .env ao lado do projeto (veja o .env.exemplo).");

        var limiteConfigurado = int.TryParse(
            _configuration["IA:Groq:MaxCompletionTokens"],
            out var limite) && limite > 0
                ? limite
                : LimiteTokensPadrao;

        var maxTokens = Math.Clamp(limiteConfigurado, LimiteTokensMinimo, LimiteTokensMaximo);
        var listaExemplos = camposSolicitados.Count > 0
            ? Array.Empty<ExemploFewShot>()
            : exemplos?.Take(1).ToArray() ?? Array.Empty<ExemploFewShot>();

        var resposta = await EnviarRequisicaoAsync(
            baseUrl,
            apiKey,
            modelo,
            MontarMensagens(textoDocumento, tipoDocumento, listaExemplos, camposSolicitados, true),
            maxTokens,
            true,
            cancellationToken);

        if (RespostaExcedeuLimite(resposta.StatusCode, resposta.Conteudo))
        {
            _log.LogWarning("Limite da Groq excedido. Tentando novamente sem exemplos e com menos tokens de saída.");

            maxTokens = Math.Max(LimiteTokensMinimo, maxTokens / 2);

            resposta = await EnviarRequisicaoAsync(
                baseUrl,
                apiKey,
                modelo,
                MontarMensagens(textoDocumento, tipoDocumento, Array.Empty<ExemploFewShot>(), camposSolicitados, true),
                maxTokens,
                true,
                cancellationToken);
        }

        if (TerminouPorLimite(resposta.StatusCode, resposta.Conteudo) && maxTokens < LimiteTokensMaximo)
        {
            maxTokens = Math.Min(maxTokens * 2, LimiteTokensMaximo);

            _log.LogWarning("Saída da Groq cortada por limite de tokens. Repetindo com {Tokens} tokens.", maxTokens);

            resposta = await EnviarRequisicaoAsync(
                baseUrl,
                apiKey,
                modelo,
                MontarMensagens(textoDocumento, tipoDocumento, listaExemplos, camposSolicitados, true),
                maxTokens,
                true,
                cancellationToken);
        }

        if (FalhouGeracaoJson(resposta.StatusCode, resposta.Conteudo))
        {
            _log.LogWarning(
                "A Groq não gerou o JSON com schema estrito. Tentando em modo json_object. Resposta: {Resposta}",
                Truncar(resposta.Conteudo, 1000));

            resposta = await EnviarRequisicaoAsync(
                baseUrl,
                apiKey,
                modelo,
                MontarMensagens(textoDocumento, tipoDocumento, Array.Empty<ExemploFewShot>(), camposSolicitados, false),
                maxTokens,
                false,
                cancellationToken);
        }

        if ((int)resposta.StatusCode < 200 || (int)resposta.StatusCode >= 300)
            throw new HttpRequestException(
                $"HTTP {(int)resposta.StatusCode} — {Truncar(resposta.Conteudo, 2000)}");

        var conteudo = ExtrairConteudo(resposta.Conteudo);
        return Desserializar(conteudo);
    }

    private async Task<(HttpStatusCode StatusCode, string Conteudo)> EnviarRequisicaoAsync(
        string baseUrl,
        string apiKey,
        string modelo,
        object[] mensagens,
        int maxCompletionTokens,
        bool usarSchema,
        CancellationToken cancellationToken)
    {
        var requisicao = new JsonObject
        {
            ["model"] = modelo,
            ["messages"] = JsonSerializer.SerializeToNode(mensagens),
            ["temperature"] = 0,
            ["max_completion_tokens"] = maxCompletionTokens,
            ["response_format"] = usarSchema
                ? new JsonObject
                {
                    ["type"] = "json_schema",
                    ["json_schema"] = new JsonObject
                    {
                        ["name"] = NomeSchema,
                        ["strict"] = true,
                        ["schema"] = SchemaExtracao()
                    }
                }
                : new JsonObject
                {
                    ["type"] = "json_object"
                }
        };

        if (modelo.Contains("gpt-oss", StringComparison.OrdinalIgnoreCase))
            requisicao["reasoning_effort"] = "low";

        var corpo = requisicao.ToJsonString();

        for (var tentativa = 1; tentativa <= 2; tentativa++)
        {
            using var request = new HttpRequestMessage(
                HttpMethod.Post,
                $"{baseUrl.TrimEnd('/')}/chat/completions")
            {
                Content = new StringContent(
                    corpo,
                    System.Text.Encoding.UTF8,
                    "application/json")
            };

            request.Headers.Authorization =
                new AuthenticationHeaderValue("Bearer", apiKey);

            using var response = await _http.SendAsync(request, cancellationToken);
            var conteudo = await response.Content.ReadAsStringAsync(cancellationToken);

            if (response.StatusCode != HttpStatusCode.TooManyRequests || tentativa == 2)
                return (response.StatusCode, conteudo);

            var espera = response.Headers.RetryAfter?.Delta;

            if (espera is null && response.Headers.RetryAfter?.Date is DateTimeOffset data)
                espera = data - DateTimeOffset.UtcNow;

            if (espera is null)
            {
                var correspondencia = Regex.Match(
                    conteudo,
                    @"try again in ([\d.]+)s",
                    RegexOptions.IgnoreCase);

                if (correspondencia.Success &&
                    double.TryParse(
                        correspondencia.Groups[1].Value,
                        System.Globalization.NumberStyles.Any,
                        System.Globalization.CultureInfo.InvariantCulture,
                        out var segundos))
                {
                    espera = TimeSpan.FromSeconds(segundos);
                }
            }

            if (espera is null ||
                espera.Value.TotalSeconds <= 0 ||
                espera.Value.TotalSeconds > EsperaMaximaSegundos)
            {
                return (response.StatusCode, conteudo);
            }

            _log.LogWarning(
                "Limite da Groq atingido. Nova tentativa em {Segundos}s.",
                Math.Ceiling(espera.Value.TotalSeconds));

            await Task.Delay(espera.Value, cancellationToken);
        }

        throw new InvalidOperationException("Não foi possível concluir a requisição à Groq.");
    }

    private static bool RespostaExcedeuLimite(HttpStatusCode statusCode, string conteudo)
    {
        if (statusCode == HttpStatusCode.RequestEntityTooLarge)
            return true;

        return statusCode == HttpStatusCode.BadRequest &&
               (conteudo.Contains("Request too large", StringComparison.OrdinalIgnoreCase) ||
                conteudo.Contains("context_length_exceeded", StringComparison.OrdinalIgnoreCase));
    }

    private static bool TerminouPorLimite(HttpStatusCode statusCode, string conteudo)
    {
        if (statusCode != HttpStatusCode.OK)
            return false;

        try
        {
            using var json = JsonDocument.Parse(conteudo);

            return json.RootElement.GetProperty("choices")[0]
                       .TryGetProperty("finish_reason", out var motivo) &&
                   motivo.GetString() == "length";
        }
        catch (JsonException)
        {
            return false;
        }
    }

    private static bool FalhouGeracaoJson(HttpStatusCode statusCode, string conteudo)
    {
        if (statusCode == HttpStatusCode.BadRequest)
            return conteudo.Contains("json_validate_failed", StringComparison.OrdinalIgnoreCase);

        return TerminouPorLimite(statusCode, conteudo);
    }

    private static object[] MontarMensagens(
        string textoDocumento,
        string? tipoDocumento,
        IEnumerable<ExemploFewShot> exemplos,
        IReadOnlyList<string> camposSolicitados,
        bool usarSchema)
    {
        var sistema = PromptSistema(tipoDocumento, camposSolicitados);

        if (!usarSchema)
            sistema += "\n\n" + FormatoJsonObject();

        var mensagens = new List<object>
        {
            new { role = "system", content = sistema }
        };

        foreach (var exemplo in exemplos.Take(1))
        {
            if (string.IsNullOrWhiteSpace(exemplo.TextoDocumento) ||
                string.IsNullOrWhiteSpace(exemplo.JsonAprovado))
                continue;

            if (exemplo.TextoDocumento.Length > 1200 ||
                exemplo.JsonAprovado.Length > 2500)
                continue;

            try
            {
                var jsonNormalizado = NormalizarJsonExemplo(exemplo.JsonAprovado);

                mensagens.Add(new { role = "user", content = exemplo.TextoDocumento });
                mensagens.Add(new { role = "assistant", content = jsonNormalizado });
            }
            catch (JsonException)
            {
            }
        }

        mensagens.Add(new { role = "user", content = textoDocumento });

        return mensagens.ToArray();
    }

    private static string FormatoJsonObject()
    {
        return """
        ESTRUTURA OBRIGATÓRIA DO JSON:
        {
          "tipo_documento": string|null,
          "numero_documento": CAMPO,
          "serie": CAMPO,
          "chave_acesso": CAMPO,
          "natureza_operacao": CAMPO,
          "data_emissao": CAMPO,
          "data_saida": CAMPO,
          "vigencia": CAMPO,
          "protocolo": CAMPO,
          "emitente": PARTE,
          "contratante": PARTE,
          "destinatario": PARTE,
          "transportadora": PARTE,
          "valor_total": CAMPO,
          "valor_produtos": CAMPO,
          "valor_frete": CAMPO,
          "valor_desconto": CAMPO,
          "valor_impostos": CAMPO,
          "outras_despesas": CAMPO,
          "informacoes_complementares": CAMPO,
          "itens": null ou [ITEM],
          "campos_solicitados": null ou [SOLICITADO],
          "observacoes": string|null,
          "nome": CAMPO,
          "cpf": CAMPO,
          "cnpj": CAMPO
        }
        CAMPO = null ou {"valor": string|null, "trecho_origem": string|null, "confianca": number|null}
        PARTE = null ou {"nome": CAMPO, "cpf": CAMPO, "cnpj": CAMPO, "endereco": CAMPO, "telefone": CAMPO, "inscricao_estadual": CAMPO}
        ITEM = {"codigo": string|null, "descricao": string|null, "ncm": string|null, "cfop": string|null, "unidade": string|null, "quantidade": string|null, "valor_unitario": string|null, "valor_total": string|null}
        SOLICITADO = {"rotulo": string, "valor": string|null, "trecho_origem": string|null, "confianca": number|null}
        tipo_documento e observacoes são texto simples (string ou null), nunca objeto.
        Todo CAMPO é sempre um objeto com as três chaves (valor, trecho_origem, confianca) ou null, nunca uma string solta.
        O campo "valor" é sempre texto, mesmo para números.
        """;
    }

    private static string NormalizarJsonExemplo(string json)
    {
        var documento = JsonNode.Parse(json);

        if (documento is not JsonObject objeto)
            throw new JsonException("O exemplo de extração não possui um objeto JSON válido.");

        if (objeto.TryGetPropertyValue("tipo_documento", out var tipoDocumento) &&
            tipoDocumento is not null &&
            tipoDocumento.GetValueKind() != JsonValueKind.String)
            objeto["tipo_documento"] = null;

        string[] propriedades =
        [
            "tipo_documento",
            "numero_documento",
            "serie",
            "chave_acesso",
            "natureza_operacao",
            "data_emissao",
            "data_saida",
            "vigencia",
            "protocolo",
            "emitente",
            "contratante",
            "destinatario",
            "transportadora",
            "valor_total",
            "valor_produtos",
            "valor_frete",
            "valor_desconto",
            "valor_impostos",
            "outras_despesas",
            "informacoes_complementares",
            "itens",
            "campos_solicitados",
            "observacoes",
            "nome",
            "cpf",
            "cnpj"
        ];

        foreach (var propriedade in propriedades)
        {
            if (!objeto.ContainsKey(propriedade))
                objeto[propriedade] = null;
        }

        objeto["campos_solicitados"] = null;

        return objeto.ToJsonString();
    }

    private static string PromptSistema(string? tipoDocumento, IReadOnlyList<string> camposSolicitados)
    {
        var dica = string.IsNullOrWhiteSpace(tipoDocumento)
            ? string.Empty
            : $"\nO usuário classificou este documento como: {tipoDocumento}. Use essa informação apenas como referência, sem ignorar o conteúdo do documento.";

        var pedidos = camposSolicitados.Count > 0
            ? "\ncampos_solicitados: o usuário pediu explicitamente os dados abaixo. Gere UM item para CADA rótulo da lista, na mesma ordem, " +
              "com \"rotulo\" idêntico ao pedido. Procure o dado em todo o texto (inclusive tabelas, rodapé e observações). " +
              "Se o dado não existir ou não puder ser identificado com segurança, use valor = null, trecho_origem = null e confianca = null. " +
              "Não deixe de gerar o item por não ter encontrado o dado.\n" +
              "Rótulos: " + string.Join("; ", camposSolicitados.Select(c => $"\"{c}\""))
            : "\ncampos_solicitados: null.";

        return """
        Você é a LHAMA IA, especialista em leitura e extração de documentos.
        Analise todo o texto (cabeçalho, rodapé, tabelas e observações) e responda somente com o JSON.

        REGRAS:
        1. Nunca invente, complete ou corrija informações. Preserve o conteúdo original em valor, mesmo com erros de OCR.
        2. Se um dado não existir ou não puder ser identificado com segurança, use null no campo inteiro.
        3. trecho_origem é uma cópia literal e curta (no máximo 100 caracteres) do documento atual, com o rótulo que comprova a finalidade.
        4. confianca varia de 0 a 1.
        5. Não confunda pessoas ou empresas diferentes nem use informações dos exemplos.
        6. Preencha todas as propriedades, sem adicionar outras.

        CAMPOS:
        tipo_documento: identifique pelo conteúdo (nota fiscal, contrato, recibo, comprovante, pedido, declaração, relatório etc.).
        numero_documento: somente o número oficial da nota (Número, Nº, N.). Nunca use chave de acesso, protocolo, pedido ou código de autorização. Se não estiver legível, use null.
        serie: série da nota (SÉRIE).
        chave_acesso: os 44 dígitos da chave de acesso, mesmo fragmentados em grupos; copie como aparecem.
        natureza_operacao: NATUREZA DA OPERAÇÃO.
        data_emissao: somente a data de emissão. Não use recebimento, saída, vencimento ou autorização.
        data_saida: DATA DA SAÍDA / ENTRADA.
        vigencia: vigência, validade ou prazo de duração do documento ou contrato (VIGÊNCIA, VALIDADE, PRAZO, VÁLIDO ATÉ). Se houver início e fim, copie o período completo. Não use data de emissão, saída ou vencimento de pagamento.
        protocolo: protocolo de autorização ou registro, com data e horário se houver.
        emitente: quem emitiu o documento.
        contratante: quem contratou o serviço (CONTRATANTE, CLIENTE, TOMADOR DO SERVIÇO). Não presuma que é o emitente, destinatário ou transportadora.
        destinatario: quem recebe o produto ou documento (DESTINATÁRIO / REMETENTE).
        transportadora: quem realiza o transporte (TRANSPORTADOR / VOLUMES TRANSPORTADOS).
        valor_total: Valor Total da Nota ou equivalente. Não use subtotal, frete ou impostos.
        valor_produtos: Valor Total dos Produtos.
        valor_frete: Valor do Frete.
        valor_desconto: Desconto.
        valor_impostos: todos os tributos com rótulos e valores (ICMS, ICMS ST, IPI etc.), sem somar.
        outras_despesas: seguro e despesas acessórias, sem frete ou impostos.
        informacoes_complementares: texto de DADOS ADICIONAIS / INFORMAÇÕES COMPLEMENTARES.
        itens: TODAS as linhas da tabela DADOS DO PRODUTO / SERVIÇO, uma por item, sem omitir nenhuma. Colunas: CÓDIGO, DESCRIÇÃO, NCM/SH, CFOP, UN, QTD, V. UNIT, V. TOTAL. Copie literalmente; se uma coluna estiver ilegível, use null nela.
        observacoes: resumo curto de divergências, ilegibilidade ou possíveis erros de OCR.
        nome, cpf, cnpj: repetem os dados do emitente (compatibilidade).
        """ + pedidos + dica;
    }

    private static string ExtrairConteudo(string corpoResposta)
    {
        using var json = JsonDocument.Parse(corpoResposta);

        var escolha = json.RootElement.GetProperty("choices")[0];

        if (escolha.TryGetProperty("finish_reason", out var motivo) &&
            motivo.GetString() == "length")
            throw new InvalidOperationException(
                "A Groq atingiu o limite de tokens antes de concluir o JSON. Reduza o texto enviado ou ajuste IA:Groq:MaxCompletionTokens.");

        var mensagem = escolha.GetProperty("message");

        if (!mensagem.TryGetProperty("content", out var conteudoElemento) ||
            conteudoElemento.ValueKind != JsonValueKind.String)
            throw new InvalidOperationException("A Groq não retornou o conteúdo JSON esperado.");

        var conteudo = conteudoElemento.GetString();

        if (string.IsNullOrWhiteSpace(conteudo))
            throw new InvalidOperationException("O provedor retornou uma resposta vazia.");

        return conteudo;
    }

    private static ExtracaoIa Desserializar(string conteudo)
    {
        var limpo = conteudo.Trim();

        if (limpo.StartsWith("```"))
        {
            var inicio = limpo.IndexOf('\n');
            var fim = limpo.LastIndexOf("```", StringComparison.Ordinal);

            if (inicio > 0 && fim > inicio)
                limpo = limpo[(inicio + 1)..fim].Trim();
        }

        try
        {
            return JsonSerializer.Deserialize<ExtracaoIa>(limpo, OpcoesJson)
                ?? throw new InvalidOperationException("JSON de extração vazio.");
        }
        catch (JsonException erro)
        {
            throw new InvalidOperationException(
                $"O provedor devolveu um JSON inválido: {Truncar(limpo, 500)}",
                erro);
        }
    }

    private static readonly JsonSerializerOptions OpcoesJson = new()
    {
        PropertyNameCaseInsensitive = true,
        NumberHandling = JsonNumberHandling.AllowReadingFromString,
        Converters = { new TextoFlexivelConverter(), new CampoFlexivelConverter() }
    };

    private static string Truncar(string texto, int tamanho)
        => texto.Length <= tamanho ? texto : texto[..tamanho] + "...";

    private static JsonObject SchemaTexto()
    {
        return new JsonObject
        {
            ["type"] = new JsonArray("string", "null")
        };
    }

    private static JsonObject SchemaCampo()
    {
        return new JsonObject
        {
            ["type"] = new JsonArray("object", "null"),
            ["additionalProperties"] = false,
            ["required"] = new JsonArray("valor", "trecho_origem", "confianca"),
            ["properties"] = new JsonObject
            {
                ["valor"] = SchemaTexto(),
                ["trecho_origem"] = SchemaTexto(),
                ["confianca"] = new JsonObject
                {
                    ["type"] = new JsonArray("number", "null")
                }
            }
        };
    }

    private static JsonObject SchemaParte()
    {
        return new JsonObject
        {
            ["type"] = new JsonArray("object", "null"),
            ["additionalProperties"] = false,
            ["required"] = new JsonArray(
                "nome",
                "cpf",
                "cnpj",
                "endereco",
                "telefone",
                "inscricao_estadual"),
            ["properties"] = new JsonObject
            {
                ["nome"] = SchemaCampo(),
                ["cpf"] = SchemaCampo(),
                ["cnpj"] = SchemaCampo(),
                ["endereco"] = SchemaCampo(),
                ["telefone"] = SchemaCampo(),
                ["inscricao_estadual"] = SchemaCampo()
            }
        };
    }

    private static JsonObject SchemaItem()
    {
        string[] campos =
        [
            "codigo",
            "descricao",
            "ncm",
            "cfop",
            "unidade",
            "quantidade",
            "valor_unitario",
            "valor_total"
        ];

        var propriedades = new JsonObject();

        foreach (var campo in campos)
            propriedades[campo] = SchemaTexto();

        var obrigatorios = new JsonArray();

        foreach (var campo in campos)
            obrigatorios.Add(JsonValue.Create(campo));

        return new JsonObject
        {
            ["type"] = "object",
            ["additionalProperties"] = false,
            ["required"] = obrigatorios,
            ["properties"] = propriedades
        };
    }

    private static JsonObject SchemaCampoSolicitado()
    {
        return new JsonObject
        {
            ["type"] = "object",
            ["additionalProperties"] = false,
            ["required"] = new JsonArray("rotulo", "valor", "trecho_origem", "confianca"),
            ["properties"] = new JsonObject
            {
                ["rotulo"] = new JsonObject { ["type"] = "string" },
                ["valor"] = SchemaTexto(),
                ["trecho_origem"] = SchemaTexto(),
                ["confianca"] = new JsonObject
                {
                    ["type"] = new JsonArray("number", "null")
                }
            }
        };
    }

    private static JsonObject SchemaExtracao()
    {
        return new JsonObject
        {
            ["type"] = "object",
            ["additionalProperties"] = false,
            ["required"] = new JsonArray(
                "tipo_documento",
                "numero_documento",
                "serie",
                "chave_acesso",
                "natureza_operacao",
                "data_emissao",
                "data_saida",
                "vigencia",
                "protocolo",
                "emitente",
                "contratante",
                "destinatario",
                "transportadora",
                "valor_total",
                "valor_produtos",
                "valor_frete",
                "valor_desconto",
                "valor_impostos",
                "outras_despesas",
                "informacoes_complementares",
                "itens",
                "campos_solicitados",
                "observacoes",
                "nome",
                "cpf",
                "cnpj"),
            ["properties"] = new JsonObject
            {
                ["tipo_documento"] = SchemaTexto(),
                ["numero_documento"] = SchemaCampo(),
                ["serie"] = SchemaCampo(),
                ["chave_acesso"] = SchemaCampo(),
                ["natureza_operacao"] = SchemaCampo(),
                ["data_emissao"] = SchemaCampo(),
                ["data_saida"] = SchemaCampo(),
                ["vigencia"] = SchemaCampo(),
                ["protocolo"] = SchemaCampo(),
                ["emitente"] = SchemaParte(),
                ["contratante"] = SchemaParte(),
                ["destinatario"] = SchemaParte(),
                ["transportadora"] = SchemaParte(),
                ["valor_total"] = SchemaCampo(),
                ["valor_produtos"] = SchemaCampo(),
                ["valor_frete"] = SchemaCampo(),
                ["valor_desconto"] = SchemaCampo(),
                ["valor_impostos"] = SchemaCampo(),
                ["outras_despesas"] = SchemaCampo(),
                ["informacoes_complementares"] = SchemaCampo(),
                ["itens"] = new JsonObject
                {
                    ["type"] = new JsonArray("array", "null"),
                    ["items"] = SchemaItem()
                },
                ["campos_solicitados"] = new JsonObject
                {
                    ["type"] = new JsonArray("array", "null"),
                    ["items"] = SchemaCampoSolicitado()
                },
                ["observacoes"] = SchemaTexto(),
                ["nome"] = SchemaCampo(),
                ["cpf"] = SchemaCampo(),
                ["cnpj"] = SchemaCampo()
            }
        };
    }
}