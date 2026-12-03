using System.Net;
using System.Net.Mail;

namespace LabFlowAPI.Utils;

public class CodigoEmailService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<CodigoEmailService> _logger;

    public CodigoEmailService(IConfiguration configuration, ILogger<CodigoEmailService> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    public async Task EnviarCodigoAsync(string destino, string codigo, int minutos)
    {
        try
        {
            var usuario = _configuration["Email:Usuario"]!;

            using var cliente = new SmtpClient(
                _configuration["Email:Host"],
                _configuration.GetValue("Email:Porta", 587))
            {
                EnableSsl = true,
                Credentials = new NetworkCredential(usuario, _configuration["Email:Senha"])
            };

            using var mensagem = new MailMessage(
                usuario,
                destino,
                "LabFlow - Redefinição de senha",
                $"Seu código é {codigo}. Ele vale por {minutos} minutos.\n\nSe você não pediu a redefinição, ignore este e-mail.");

            await cliente.SendMailAsync(mensagem);
        }
        catch (Exception erro)
        {
            _logger.LogError(erro, "Falha ao enviar o e-mail de redefinição de senha.");
        }
    }
}