using LabFlowAPI.DTO;
using LabFlowAPI.Interface;
using LabFlowAPI.Models;
using LabFlowAPI.Utils;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LabFlowAPI.Controllers;

[Route("api/[controller]")]
[ApiController]
public class UsuarioController : ControllerBase
{
    private const string MensagemEmailDuplicado = "Este email já está cadastrado.";
    private const string ProvedorExcluido = "Excluido";

    private readonly IUsuarioRepository _usuarioRepository;
    private readonly IHistoricoRepository _historicoRepository;

    public UsuarioController(
        IUsuarioRepository usuarioRepository,
        IHistoricoRepository historicoRepository)
    {
        _usuarioRepository = usuarioRepository;
        _historicoRepository = historicoRepository;
    }

    // POST: api/Usuario/registro
    [AllowAnonymous]
    [HttpPost("registro")]
    public IActionResult Registro(RegistroDTO dto)
    {
        try
        {
            var email = dto.Email!.Trim().ToLowerInvariant();

            if (_usuarioRepository.EmailExiste(email))
            {
                return Conflict(MensagemEmailDuplicado);
            }

            // Todo cadastro novo entra como Funcionario.
            // Quem promove para Revisor/Administrador é um administrador.
            var novoUsuario = new Usuario
            {
                Nome = dto.Nome!.Trim(),
                Email = email,
                Cargo = dto.Cargo?.Trim(),
                Telefone = string.IsNullOrWhiteSpace(dto.Telefone) ? null : dto.Telefone.Trim(),
                ProvedorLogin = "Local",
                PerfilAcesso = Perfis.Funcionario,
                Ativo = true,
                DataCriacao = DateTime.Now
            };

            _usuarioRepository.Cadastrar(novoUsuario, dto.Senha!);
            _historicoRepository.Registrar(null, novoUsuario.IdUsuario, "Cadastro de usuário");

            return CreatedAtAction(nameof(GetPorId), new { id = novoUsuario.IdUsuario }, Mapear(novoUsuario));
        }
        catch (Exception erro)
        {
            return BadRequest(erro.Message);
        }
    }

    // POST: api/Usuario/login
    [AllowAnonymous]
    [HttpPost("login")]
    public IActionResult Login(LoginDTO dto, [FromServices] IConfiguration configuration)
    {
        try
        {
            var email = dto.Email!.Trim().ToLowerInvariant();

            var usuario = _usuarioRepository.BuscarPorEmailESenha(email, dto.Senha!);

            // Mesma mensagem para qualquer falha, para não revelar se o email existe
            if (usuario == null)
            {
                return Unauthorized("Email ou senha inválidos.");
            }

            _historicoRepository.Registrar(null, usuario.IdUsuario, "Login");

            var (token, expiraEm) = GeradorToken.Gerar(usuario, configuration);

            return Ok(new LoginResponseDTO
            {
                Token = token,
                ExpiraEm = expiraEm,
                IdUsuario = usuario.IdUsuario,
                Nome = usuario.Nome,
                Email = usuario.Email,
                PerfilAcesso = usuario.PerfilAcesso
            });
        }
        catch (Exception erro)
        {
            return BadRequest(erro.Message);
        }
    }

    // GET: api/Usuario/me
    [Authorize]
    [HttpGet("me")]
    public IActionResult GetMeuPerfil()
    {
        var idUsuario = User.GetIdUsuario();

        if (idUsuario == null)
        {
            return Unauthorized();
        }

        var usuario = _usuarioRepository.BuscarPorId(idUsuario.Value);

        return usuario == null ? NotFound("Usuário não encontrado.") : Ok(Mapear(usuario));
    }

    // PUT: api/Usuario/me
    [Authorize]
    [HttpPut("me")]
    public IActionResult AtualizarMeuPerfil(AtualizarUsuarioDTO dto)
    {
        var idUsuario = User.GetIdUsuario();

        if (idUsuario == null)
        {
            return Unauthorized();
        }

        return AtualizarDados(idUsuario.Value, dto);
    }

    // PUT: api/Usuario/me/senha
    // Senha atual errada devolve 400 (e não 401): o front trata 401 como sessão expirada.
    [Authorize]
    [HttpPut("me/senha")]
    public IActionResult AlterarMinhaSenha(AlterarSenhaDTO dto)
    {
        var idUsuario = User.GetIdUsuario();

        if (idUsuario == null)
        {
            return Unauthorized();
        }

        try
        {
            var usuario = _usuarioRepository.BuscarPorId(idUsuario.Value);

            if (usuario == null || usuario.ProvedorLogin == ProvedorExcluido)
            {
                return NotFound("Usuário não encontrado.");
            }

            if (usuario.ProvedorLogin != "Local")
            {
                return BadRequest("Esta conta não usa senha local.");
            }

            if (!_usuarioRepository.SenhaConfere(idUsuario.Value, dto.SenhaAtual!))
            {
                return BadRequest("A senha atual está incorreta.");
            }

            if (dto.SenhaAtual == dto.NovaSenha)
            {
                return BadRequest("A nova senha deve ser diferente da senha atual.");
            }

            return _usuarioRepository.AlterarSenha(idUsuario.Value, dto.NovaSenha!)
                ? NoContent()
                : NotFound("Usuário não encontrado.");
        }
        catch (Exception erro)
        {
            return BadRequest(erro.Message);
        }
    }

    // GET: api/Usuario
    [Authorize(Roles = Perfis.Administrador)]
    [HttpGet]
    public IActionResult Get()
    {
        try
        {
            return Ok(_usuarioRepository.Listar().Select(Mapear));
        }
        catch (Exception erro)
        {
            return BadRequest(erro.Message);
        }
    }

    // GET: api/Usuario/{id}
    [Authorize]
    [HttpGet("{id:int}")]
    public IActionResult GetPorId(int id)
    {
        // Cada um vê o próprio perfil; administradores veem qualquer um
        if (User.GetIdUsuario() != id && !User.IsInRole(Perfis.Administrador))
        {
            return Forbid();
        }

        var usuario = _usuarioRepository.BuscarPorId(id);

        return usuario == null ? NotFound("Usuário não encontrado.") : Ok(Mapear(usuario));
    }

    // PUT: api/Usuario/{id}
    [Authorize(Roles = Perfis.Administrador)]
    [HttpPut("{id:int}")]
    public IActionResult AtualizarUsuario(int id, AtualizarUsuarioDTO dto)
    {
        return AtualizarDados(id, dto);
    }

    // PUT: api/Usuario/{id}/perfil
    [Authorize(Roles = Perfis.Administrador)]
    [HttpPut("{id:int}/perfil")]
    public IActionResult AlterarPerfil(int id, AlterarPerfilDTO dto)
    {
        if (!Perfis.Todos.Contains(dto.PerfilAcesso))
        {
            return BadRequest($"Perfil inválido. Use: {string.Join(", ", Perfis.Todos)}.");
        }

        var idLogado = User.GetIdUsuario();

        // Evita que o administrador tire o próprio acesso sem querer
        if (idLogado == id && dto.PerfilAcesso != Perfis.Administrador)
        {
            return BadRequest("Você não pode remover seu próprio perfil de administrador.");
        }

        try
        {
            return _usuarioRepository.AlterarPerfil(id, dto.PerfilAcesso!, idLogado)
                ? NoContent()
                : NotFound("Usuário não encontrado.");
        }
        catch (Exception erro)
        {
            return BadRequest(erro.Message);
        }
    }

    private IActionResult AtualizarDados(int id, AtualizarUsuarioDTO dto)
    {
        var email = dto.Email!.Trim().ToLowerInvariant();

        try
        {
            var usuario = _usuarioRepository.BuscarPorId(id);

            if (usuario == null || usuario.ProvedorLogin == ProvedorExcluido)
            {
                return NotFound("Usuário não encontrado.");
            }

            if (_usuarioRepository.EmailExisteParaOutro(email, id))
            {
                return Conflict(MensagemEmailDuplicado);
            }

            var atualizado = _usuarioRepository.AtualizarDados(
                id,
                dto.Nome!.Trim(),
                email,
                string.IsNullOrWhiteSpace(dto.Cargo) ? null : dto.Cargo.Trim(),
                string.IsNullOrWhiteSpace(dto.Telefone) ? null : dto.Telefone.Trim());

            return atualizado == null ? NotFound("Usuário não encontrado.") : Ok(Mapear(atualizado));
        }
        catch (DbUpdateException) when (_usuarioRepository.EmailExisteParaOutro(email, id))
        {
            // Outro cadastro com o mesmo e-mail entrou entre a checagem e o salvamento
            return Conflict(MensagemEmailDuplicado);
        }
        catch (Exception erro)
        {
            return BadRequest(erro.Message);
        }
    }

    // A senha nunca sai da API: a resposta usa o DTO, não a entidade
    private static UsuarioResponseDTO Mapear(Usuario u) => new()
    {
        IdUsuario = u.IdUsuario,
        Nome = u.Nome,
        Email = u.Email,
        Cargo = u.Cargo,
        Telefone = u.Telefone,
        PerfilAcesso = u.PerfilAcesso,
        Ativo = u.Ativo == true
    };


    // PUT: api/Usuario/{id}/reativar
    [Authorize(Roles = Perfis.Administrador)]
    [HttpPut("{id:int}/reativar")]
    public IActionResult Reativar(int id)
    {
        try
        {
            return _usuarioRepository.AlterarAtivo(id, true, User.GetIdUsuario())
                ? NoContent()
                : NotFound("Usuário não encontrado.");
        }
        catch (Exception erro)
        {
            return BadRequest(erro.Message);
        }
    }

    // DELETE: api/Usuario/{id}
    // Soft delete: desativa o acesso, inutiliza a senha e libera o e-mail para um novo
    // cadastro. O usuário e todo o histórico dele continuam no banco.
    [Authorize(Roles = Perfis.Administrador)]
    [HttpDelete("{id:int}")]
    public IActionResult Excluir(int id)
    {
        var idLogado = User.GetIdUsuario();

        // Evita que o administrador se exclua e deixe o sistema sem acesso
        if (idLogado == id)
        {
            return BadRequest("Você não pode excluir a sua própria conta.");
        }

        try
        {
            var usuario = _usuarioRepository.BuscarPorId(id);

            if (usuario == null)
            {
                return NotFound("Usuário não encontrado.");
            }

            if (usuario.Ativo != true)
            {
                return Conflict("Este usuário já está desativado ou excluído.");
            }

            // Um administrador precisa existir enquanto o sistema estiver em uso
            if (usuario.PerfilAcesso == Perfis.Administrador)
            {
                return Conflict("Rebaixe o perfil do administrador antes de excluí-lo.");
            }

            return _usuarioRepository.Excluir(id, idLogado)
                ? NoContent()
                : NotFound("Usuário não encontrado.");
        }
        catch (Exception erro)
        {
            return BadRequest(erro.Message);
        }
    }
}