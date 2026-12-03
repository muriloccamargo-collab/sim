using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace LabFlowAPI.Services.IA;

public class LhamaIaService : ILhamaIa
{
    private const string NomeSchema = "extracao_documento";
    private const int LimiteTokensPadrao = 4096;
    private const int LimiteTokensMinimo = 1024;
    private const int LimiteTokensMaximo = 16384;
    private const int EsperaMaximaSegundos = 10;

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
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(textoDocumento))
            throw new ArgumentException("O texto do documento está vazio.", nameof(textoDocumento));

        textoDocumento = Regex.Replace(textoDocumento, @"(\s*\n){2,}", "\n").Trim();

        _log.LogInformation("Texto enviado à IA: {Tamanho} caracteres.", textoDocumento.Length);

        try
        {
            var extracao = await ChamarProvedorAsync(textoDocumento, tipoDocumento, exemplos, cancellationToken);
            return (extracao, "groq");
        }
        catch (Exception erro) when (erro is not OperationCanceledException)
        {
            _log.LogError(erro, "Falha na extração utilizando a Groq.");
            throw new InvalidOperationException($"A Groq não conseguiu extrair o documento: {erro.Message}", erro);
        }
    }

    private async Task<ExtracaoIa> ChamarProvedorAsync(
        string textoDocumento,
        string? tipoDocumento,
        IEnumerable<ExemploFewShot> exemplos,
        CancellationToken cancellationToken)
    {
        var baseUrl = _configuration["IA:Groq:BaseUrl"]
            ?? throw new InvalidOperationException("IA:Groq:BaseUrl não configurado.");

        var modelo = _configuration["IA:Groq:Model"]
            ?? throw new InvalidOperationException("IA:Groq:Model não configurado.");

        var apiKey = _configuration["IA:Groq:ApiKey"];

        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("IA:Groq:ApiKey não configurada. Configure usando dotnet user-secrets.");

        var limiteConfigurado = int.TryParse(
            _configuration["IA:Groq:MaxCompletionTokens"],
            out var limite) && limite > 0
                ? limite
                : LimiteTokensPadrao;

        var maxTokens = Math.Clamp(limiteConfigurado, LimiteTokensMinimo, LimiteTokensMaximo);
        var listaExemplos = exemplos?.Take(1).ToArray() ?? Array.Empty<ExemploFewShot>();

        var resposta = await EnviarRequisicaoAsync(
            baseUrl,
            apiKey,
            modelo,
            MontarMensagens(textoDocumento, tipoDocumento, listaExemplos, true),
            maxTokens,
            true,
            cancellationToken);

        while (RespostaExcedeuLimite(resposta.StatusCode, resposta.Conteudo) && maxTokens > LimiteTokensMinimo)
        {
            maxTokens = Math.Max(LimiteTokensMinimo, maxTokens / 2);

            _log.LogWarning(
                "Limite da Groq excedido. Tentando sem exemplos e com {Tokens} tokens de saída.",
                maxTokens);

            resposta = await EnviarRequisicaoAsync(
                baseUrl,
                apiKey,
                modelo,
                MontarMensagens(textoDocumento, tipoDocumento, Array.Empty<ExemploFewShot>(), true),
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
                MontarMensagens(textoDocumento, tipoDocumento, Array.Empty<ExemploFewShot>(), false),
                maxTokens,
                false,
                cancellationToken);
        }

        if ((int)resposta.StatusCode < 200 || (int)resposta.StatusCode >= 300)
            throw new HttpRequestException(
                $"HTTP {(int)resposta.StatusCode} — {Truncar(resposta.Conteudo, 2000)}");

        var conteudo = ExtrairConteudo(resposta.Conteudo);
        var extracaoLida = Desserializar(conteudo);
        RegistroIntegracoes.Registrar(conteudo);
        return extracaoLida;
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
                conteudo.Contains("context_length_exceeded", StringComparison.OrdinalIgnoreCase) ||
                conteudo.Contains("max_completion_tokens", StringComparison.OrdinalIgnoreCase));
    }

    private static bool FalhouGeracaoJson(HttpStatusCode statusCode, string conteudo)
    {
        if (statusCode == HttpStatusCode.BadRequest)
            return conteudo.Contains("json_validate_failed", StringComparison.OrdinalIgnoreCase);

        if (statusCode != HttpStatusCode.OK)
            return false;

        using var json = JsonDocument.Parse(conteudo);

        return json.RootElement.GetProperty("choices")[0].TryGetProperty("finish_reason", out var motivo) &&
               motivo.GetString() == "length";
    }

    private static object[] MontarMensagens(
        string textoDocumento,
        string? tipoDocumento,
        IEnumerable<ExemploFewShot> exemplos,
        bool usarSchema)
    {
        var sistema = PromptSistema(tipoDocumento);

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
          "observacoes": string|null,
          "nome": CAMPO,
          "cpf": CAMPO,
          "cnpj": CAMPO
        }
        CAMPO = null ou {"valor": string|null, "trecho_origem": string|null, "confianca": number|null}
        PARTE = null ou {"nome": CAMPO, "cpf": CAMPO, "cnpj": CAMPO, "endereco": CAMPO, "telefone": CAMPO, "inscricao_estadual": CAMPO}
        ITEM = {"codigo": string|null, "descricao": string|null, "ncm": string|null, "cfop": string|null, "unidade": string|null, "quantidade": string|null, "valor_unitario": string|null, "valor_total": string|null}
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

        return objeto.ToJsonString();
    }

    private static string PromptSistema(string? tipoDocumento)
    {
        var dica = string.IsNullOrWhiteSpace(tipoDocumento)
            ? string.Empty
            : $"\nO usuário classificou este documento como: {tipoDocumento}. Use essa informação apenas como referência, sem ignorar o conteúdo do documento.";

        return """
        Você é a LHAMA IA, especialista em leitura e extração de documentos.
        Leia o texto inteiro, do início ao fim (todas as páginas, cabeçalho, rodapé, tabelas e observações), e responda somente com o JSON.

        REGRAS:
        1. Nunca invente, complete ou corrija informações. Preserve o conteúdo original em valor, mesmo com erros de OCR.
        2. Se um dado não existir ou não puder ser identificado com segurança, use null no campo inteiro.
        3. trecho_origem é uma cópia literal e curta (no máximo 100 caracteres) do documento atual, com o rótulo que comprova a finalidade.
        4. confianca varia de 0 a 1.
        5. Não confunda pessoas ou empresas diferentes nem use informações dos exemplos.
        6. Preencha todas as propriedades, sem adicionar outras.
        7. Nenhuma informação relevante pode ficar de fora: o que não couber em um campo específico vai para informacoes_complementares.
        8. O documento pode não ser uma nota fiscal. Nesse caso, preencha os campos equivalentes que existirem.
        9. O texto pode vir com rótulo e conteúdo grudados, sem espaço ou quebra de linha (exemplo: "CPF000.000.000-00"). Separe o rótulo do conteúdo antes de preencher.
        10. Antes de responder, percorra cada seção do documento e confirme que todos os dados dela aparecem em algum campo. Razão social, nome fantasia, e-mail, finalidade e responsável, quando preenchidos e sem campo próprio, vão obrigatoriamente para informacoes_complementares.

        CAMPOS:
        tipo_documento: identifique pelo conteúdo (nota fiscal, contrato, recibo, comprovante, pedido, declaração, relatório etc.).
        numero_documento: somente o número oficial do documento (Número, Nº, N.). Nunca use chave de acesso, protocolo, pedido ou código de autorização. Se não estiver legível, use null.
        serie: série da nota (SÉRIE).
        chave_acesso: os 44 dígitos da chave de acesso, mesmo fragmentados em grupos; copie como aparecem.
        natureza_operacao: NATUREZA DA OPERAÇÃO.
        data_emissao: somente a data de emissão. Não use recebimento, saída, vencimento ou autorização.
        data_saida: DATA DA SAÍDA / ENTRADA.
        protocolo: protocolo de autorização ou registro, com data e horário se houver.
        emitente: quem emitiu o documento.
        contratante: a outra parte do documento (CONTRATANTE, CLIENTE, TOMADOR DO SERVIÇO, DOADOR, PAGADOR, COMPRADOR, ALUNO, PACIENTE). Sempre que houver um bloco de dados dessa pessoa ou empresa, preencha nome, cpf, cnpj, endereco e telefone. Não presuma que é o emitente, destinatário ou transportadora.
        destinatario: quem recebe o produto ou documento (DESTINATÁRIO / REMETENTE).
        transportadora: quem realiza o transporte (TRANSPORTADOR / VOLUMES TRANSPORTADOS).
        valor_total: Valor Total da Nota ou equivalente. Não use subtotal, frete ou impostos.
        valor_produtos: Valor Total dos Produtos.
        valor_frete: Valor do Frete.
        valor_desconto: Desconto.
        valor_impostos: todos os tributos com rótulos e valores (ICMS, ICMS ST, IPI etc.), sem somar.
        outras_despesas: seguro e despesas acessórias, sem frete ou impostos.
        informacoes_complementares: em valor, o texto de DADOS ADICIONAIS / INFORMAÇÕES COMPLEMENTARES e também todas as informações sem campo próprio (vencimentos, prazos, forma de pagamento, dados bancários, cláusulas, assinaturas, e-mails, resultados, medições etc.), uma por linha no formato "Rótulo: conteúdo".
        itens: TODAS as linhas de todas as tabelas de produtos ou serviços, inclusive as que continuam em outras páginas, uma por item, sem omitir nem resumir. Colunas: CÓDIGO, DESCRIÇÃO, NCM/SH, CFOP, UN, QTD, V. UNIT, V. TOTAL. Copie literalmente; se uma coluna não existir ou estiver ilegível, use null nela.
        observacoes: resumo curto de divergências, ilegibilidade ou possíveis erros de OCR.
        nome, cpf, cnpj: repetem os dados do emitente (compatibilidade).
        """ + dica;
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
                ["observacoes"] = SchemaTexto(),
                ["nome"] = SchemaCampo(),
                ["cpf"] = SchemaCampo(),
                ["cnpj"] = SchemaCampo()
            }
        };
    }
}

public record IntegracaoRegistrada(string Nome, string? Cnpj, DateTimeOffset UltimaSincronizacao);

public static class RegistroIntegracoes
{
    private static readonly string Caminho = Path.Combine(AppContext.BaseDirectory, "integracoes-lidas.json");
    private static readonly object Trava = new();

    public static List<IntegracaoRegistrada> Listar()
    {
        lock (Trava)
            return Carregar().OrderByDescending(i => i.UltimaSincronizacao).ToList();
    }

    public static void Registrar(string conteudo)
    {
        try
        {
            var inicio = conteudo.IndexOf('{');
            var fim = conteudo.LastIndexOf('}');

            if (inicio < 0 || fim <= inicio)
                return;

            var raiz = JsonNode.Parse(conteudo[inicio..(fim + 1)]) as JsonObject;
            var emitente = raiz?["emitente"] as JsonObject;
            var nome = LerValor(emitente?["nome"]);

            if (string.IsNullOrWhiteSpace(nome))
                return;

            var cnpj = new string((LerValor(emitente?["cnpj"]) ?? "").Where(char.IsDigit).ToArray());

            if (cnpj.Length != 14 || cnpj.All(d => d == '0'))
                cnpj = "";

            lock (Trava)
            {
                var lista = Carregar();
                var existente = lista.FirstOrDefault(i =>
                    (cnpj.Length > 0 && i.Cnpj == cnpj) ||
                    ((cnpj.Length == 0 || string.IsNullOrEmpty(i.Cnpj)) && Normalizar(i.Nome) == Normalizar(nome)));

                if (existente is null)
                    lista.Add(new IntegracaoRegistrada(nome.Trim(), cnpj, DateTimeOffset.Now));
                else
                    lista[lista.IndexOf(existente)] = existente with
                    {
                        Cnpj = cnpj.Length > 0 ? cnpj : existente.Cnpj,
                        UltimaSincronizacao = DateTimeOffset.Now
                    };

                File.WriteAllText(Caminho, JsonSerializer.Serialize(lista));
            }
        }
        catch (Exception erro) when (erro is IOException or UnauthorizedAccessException or JsonException)
        {
        }
    }

    private static List<IntegracaoRegistrada> Carregar()
    {
        try
        {
            return File.Exists(Caminho)
                ? JsonSerializer.Deserialize<List<IntegracaoRegistrada>>(File.ReadAllText(Caminho)) ?? new()
                : new();
        }
        catch (Exception erro) when (erro is IOException or UnauthorizedAccessException or JsonException)
        {
            return new();
        }
    }

    private static string? LerValor(JsonNode? no)
    {
        var valor = no is JsonObject campo ? campo["valor"] : no;
        return valor is JsonValue texto && texto.TryGetValue<string>(out var resultado) ? resultado : null;
    }

    private static string Normalizar(string nome)
    {
        var letras = nome.Normalize(System.Text.NormalizationForm.FormD)
            .Where(char.IsLetterOrDigit)
            .ToArray();

        return new string(letras).ToLowerInvariant();
    }
}