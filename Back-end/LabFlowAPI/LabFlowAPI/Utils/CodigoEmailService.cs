using System.Net;
using System.Net.Mail;
using System.Text;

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
            var host = _configuration["Email:Host"];
            var usuario = _configuration["Email:Usuario"];
            var senha = _configuration["Email:Senha"];
            var porta = _configuration.GetValue("Email:Porta", 587);

            // Remetente opcional: alguns provedores (SendGrid, Mailgun) usam um usuário
            // de login que não é um e-mail válido. Sem "Email:Remetente", usa o próprio usuário.
            var remetente = _configuration["Email:Remetente"];

            if (string.IsNullOrWhiteSpace(remetente))
            {
                remetente = usuario;
            }

            var faltando = new List<string>();

            if (string.IsNullOrWhiteSpace(host)) faltando.Add("Email:Host");
            if (string.IsNullOrWhiteSpace(usuario)) faltando.Add("Email:Usuario");
            if (string.IsNullOrWhiteSpace(senha)) faltando.Add("Email:Senha");

            if (faltando.Count > 0)
            {
                _logger.LogError(
                    "E-mail de redefinição de senha NÃO enviado: configuração ausente: {Chaves}.",
                    string.Join(", ", faltando));

                return;
            }

            using var cliente = new SmtpClient(host, porta)
            {
                EnableSsl = true,
                Timeout = 20000,
                Credentials = new NetworkCredential(usuario, senha)
            };

            using var mensagem = new MailMessage(remetente!, destino)
            {
                Subject = "LabFlow - Redefinição de senha",
                Body = $"Seu código é {codigo}. Ele vale por {minutos} minutos.\n\nSe você não pediu a redefinição, ignore este e-mail.",
                SubjectEncoding = Encoding.UTF8,
                BodyEncoding = Encoding.UTF8
            };

            await cliente.SendMailAsync(mensagem);

            _logger.LogInformation("E-mail de redefinição de senha enviado pelo servidor SMTP.");
        }
        catch (Exception erro)
        {
            _logger.LogError(erro, "Falha ao enviar o e-mail de redefinição de senha.");
        }
    }
}