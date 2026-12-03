using System.Security.Cryptography;
using LabFlowAPI.DTO;
using LabFlowAPI.Interface;
using LabFlowAPI.Utils;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;

namespace LabFlowAPI.Controllers;

[Route("api/Usuario")]
[ApiController]
[AllowAnonymous]
public class RedefinicaoSenhaController : ControllerBase
{
    private const int MinutosValidade = 15;
    private const int MaximoTentativas = 5;
    private const int MaximoPedidosPorHora = 5;
    private const string MensagemEnvio = "Se o e-mail estiver cadastrado, você receberá um código.";
    private const string MensagemCodigoInvalido = "Código inválido ou expirado.";

    private static readonly object Trava = new();

    private readonly IUsuarioRepository _usuarioRepository;
    private readonly IMemoryCache _cache;
    private readonly CodigoEmailService _emailService;

    public RedefinicaoSenhaController(
        IUsuarioRepository usuarioRepository,
        IMemoryCache cache,
        CodigoEmailService emailService)
    {
        _usuarioRepository = usuarioRepository;
        _cache = cache;
        _emailService = emailService;
    }

    private class Pedido
    {
        public string CodigoHash { get; init; } = null!;
        public int IdUsuario { get; init; }
        public int Tentativas { get; set; }
    }

    private class Contador
    {
        public int Total { get; set; }
    }

    [HttpPost("esqueci-senha")]
    public IActionResult EsqueciSenha(EsqueciSenhaDTO dto)
    {
        var email = dto.Email!.Trim().ToLowerInvariant();

        lock (Trava)
        {
            var contador = _cache.GetOrCreate($"limite:{email}", entrada =>
            {
                entrada.AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(1);
                return new Contador();
            })!;

            if (contador.Total >= MaximoPedidosPorHora)
            {
                return StatusCode(429, "Muitos pedidos. Tente novamente mais tarde.");
            }

            contador.Total++;
        }

        var usuario = _usuarioRepository.BuscarPorEmail(email);

        if (usuario != null && usuario.Ativo == true && usuario.ProvedorLogin == "Local")
        {
            var codigo = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");

            _cache.Set(
                $"codigo:{email}",
                new Pedido { CodigoHash = Criptografia.GerarHash(codigo), IdUsuario = usuario.IdUsuario },
                TimeSpan.FromMinutes(MinutosValidade));

            _ = _emailService.EnviarCodigoAsync(email, codigo, MinutosValidade);
        }

        return Ok(MensagemEnvio);
    }

    [HttpPost("redefinir-senha")]
    public IActionResult RedefinirSenha(RedefinirSenhaDTO dto)
    {
        var email = dto.Email!.Trim().ToLowerInvariant();
        var chave = $"codigo:{email}";

        lock (Trava)
        {
            if (!_cache.TryGetValue(chave, out Pedido? pedido) || pedido == null)
            {
                return BadRequest(MensagemCodigoInvalido);
            }

            if (!Criptografia.CompararHash(dto.Codigo!.Trim(), pedido.CodigoHash))
            {
                pedido.Tentativas++;

                if (pedido.Tentativas >= MaximoTentativas)
                {
                    _cache.Remove(chave);
                }

                return BadRequest(MensagemCodigoInvalido);
            }

            var usuario = _usuarioRepository.BuscarPorId(pedido.IdUsuario);

            if (usuario == null || usuario.Ativo != true || usuario.ProvedorLogin != "Local")
            {
                return BadRequest(MensagemCodigoInvalido);
            }

            if (!_usuarioRepository.AlterarSenha(pedido.IdUsuario, dto.NovaSenha!))
            {
                return BadRequest(MensagemCodigoInvalido);
            }

            _cache.Remove(chave);
        }

        return NoContent();
    }
}