
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

namespace LabFlowAPI.Services.IA
{
	public class GroqService
	{
		private readonly HttpClient _httpClient;
		private readonly IConfiguration _configuration;

		public GroqService(
			HttpClient httpClient,
			IConfiguration configuration)
		{
			_httpClient = httpClient;
			_configuration = configuration;
		}

		public async Task<string> GerarRespostaAsync(
			string mensagem,
			CancellationToken cancellationToken = default)
		{
			if (string.IsNullOrWhiteSpace(mensagem))
				throw new ArgumentException(
					"A mensagem não pode estar vazia.");

			var apiKey = _configuration["IA:Groq:ApiKey"];

			if (string.IsNullOrWhiteSpace(apiKey))
				throw new InvalidOperationException(
					"A chave da API Groq não foi configurada. " +
                    "Coloque IA__Groq__ApiKey=gsk_... no arquivo .env " +
					"ao lado do projeto (veja o .env.exemplo).");

			var model = _configuration["IA:Groq:Model"]
				?? "openai/gpt-oss-120b";

			var requisicao = new
			{
				model,
				messages = new[]
				{
					new
					{
						role = "system",
						content = """
                        Você é o motor de inteligência artificial da LHAMA IA.
                        Sua especialidade é processamento e interpretação
                        de documentos.

                        REGRAS:
                        1. Não invente informações.
                        2. Não presuma dados ausentes.
                        3. Preserve os valores originais.
                        4. Identifique informações ilegíveis.
                        5. Informe inconsistências encontradas.
                        6. Responda em português.
                        7. Diferencie dados extraídos de inferências.
                        """
					},
					new
					{
						role = "user",
						content = mensagem
					}
				},
				temperature = 0.1
			};

			// Monta a URL completa a partir do BaseUrl. Concatenar aqui (em vez
			// de depender do BaseAddress do HttpClient) evita a perda do último
			// segmento do caminho quando a barra fica em falta.
			var baseUrl = (_configuration["IA:Groq:BaseUrl"]
				?? "https://api.groq.com/openai/v1").TrimEnd('/');

			using var request = new HttpRequestMessage(
				HttpMethod.Post,
				$"{baseUrl}/chat/completions");

			request.Headers.Authorization =
				new AuthenticationHeaderValue("Bearer", apiKey);

			request.Content = JsonContent.Create(requisicao);

			using var response = await _httpClient.SendAsync(
				request,
				cancellationToken);

			var conteudo = await response.Content.ReadAsStringAsync(
				cancellationToken);

			if (!response.IsSuccessStatusCode)
			{
				throw new HttpRequestException(
					$"Erro na API Groq: {(int)response.StatusCode}. {conteudo}");
			}

			using var json = JsonDocument.Parse(conteudo);

			var itemResposta = json.RootElement
				.GetProperty("choices")[0]
				.GetProperty("message");

			var resultado = LerTexto(itemResposta, "content");

			// Modelos de raciocínio (gpt-oss) podem devolver o conteúdo em
			// "reasoning" quando o limite de tokens corta a resposta final.
			if (string.IsNullOrWhiteSpace(resultado))
				resultado = LerTexto(itemResposta, "reasoning");

			if (string.IsNullOrWhiteSpace(resultado))
				throw new InvalidOperationException(
					"A Groq retornou uma resposta vazia.");

			return resultado;
		}

		// Lê um campo de texto do JSON sem estourar se ele não existir,
		// vier nulo ou vier em outro tipo.
		private static string? LerTexto(JsonElement elemento, string campo)
		{
			if (!elemento.TryGetProperty(campo, out var valor))
				return null;

			return valor.ValueKind == JsonValueKind.String
				? valor.GetString()
				: null;
		}
	}
}
