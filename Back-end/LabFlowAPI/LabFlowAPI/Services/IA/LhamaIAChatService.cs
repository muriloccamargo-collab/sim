
namespace LabFlowAPI.Services.IA;
public class LhamaIAChatService : ILanguageModelService
{
    private readonly GroqService _groqService;
    public LhamaIAChatService(GroqService groqService)
    {
        _groqService = groqService;
    }
    public Task<string> GerarRespostaAsync(string mensagem, CancellationToken cancellationToken = default)
    {
        return GerarRespostaAsync(mensagem, "groq", cancellationToken);
    }
    public async Task<string> GerarRespostaAsync(string mensagem, string provedor, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(mensagem))
            throw new ArgumentException("A mensagem não pode estar vazia.");
        if (!provedor.Trim().Equals("groq", StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("Provedor inválido. Utilize groq.");
        return await _groqService.GerarRespostaAsync(mensagem, cancellationToken);
    }
}
