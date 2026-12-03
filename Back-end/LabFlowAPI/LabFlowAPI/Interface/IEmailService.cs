namespace LabFlowAPI.Services.Email;

public interface IEmailService
{
    Task EnviarRedefinicaoSenhaAsync(string destinatario, string nome, string link);
}