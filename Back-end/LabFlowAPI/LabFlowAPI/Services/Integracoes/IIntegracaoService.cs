
namespace LabFlowAPI.Services.Integracoes;

public interface IIntegracaoService
{
    Task RegistrarAsync(int idExtracao,string? dadosEstruturados,CancellationToken cancellationToken=default);
}
