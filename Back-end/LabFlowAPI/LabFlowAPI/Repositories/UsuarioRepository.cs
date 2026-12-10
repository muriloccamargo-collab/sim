using LabFlowAPI.Data;
using LabFlowAPI.Interface;
using LabFlowAPI.Models;
using LabFlowAPI.Utils;

namespace LabFlowAPI.Repositories;

public class UsuarioRepository : IUsuarioRepository
{
    // Antes o e-mail inativado virava "fulano@x.com#7.excluido". O e-mail
    // agora fica intacto: a conta é barrada por Ativo = false.
    private const string ProvedorLoginExcluido = "Excluido";

    private readonly LabFlowContext _context;

    public UsuarioRepository(LabFlowContext context)
    {
        _context = context;
    }

    public void Cadastrar(Usuario novoUsuario, string senha)
    {
        novoUsuario.SenhaHash = Criptografia.GerarHash(senha);

        _context.Usuarios.Add(novoUsuario);
        _context.SaveChanges();
    }

    public bool EmailExiste(string email)
    {
        return _context.Usuarios.Any(u => u.Email == email);
    }

    public bool EmailExisteParaOutro(string email, int idIgnorar)
    {
        return _context.Usuarios.Any(u => u.Email == email && u.IdUsuario != idIgnorar);
    }

    public Usuario? BuscarPorId(int id)
    {
        return _context.Usuarios.Find(id);
    }

    public Usuario? BuscarPorEmail(string email)
    {
        return _context.Usuarios.FirstOrDefault(u => u.Email == email);
    }

    public Usuario? BuscarPorEmailESenha(string email, string senha)
    {
        var usuario = _context.Usuarios.FirstOrDefault(u => u.Email == email);

        if (usuario == null ||
            usuario.Ativo != true ||
            usuario.ProvedorLogin != "Local" ||
            string.IsNullOrEmpty(usuario.SenhaHash))
        {
            return null;
        }

        return Criptografia.CompararHash(senha, usuario.SenhaHash) ? usuario : null;
    }

    public List<Usuario> Listar()
    {
        return _context.Usuarios
            .OrderBy(u => u.Nome)
            .ToList();
    }

    public Usuario? AtualizarDados(int id, string nome, string email, string? cargo, string? telefone)
    {
        var usuario = _context.Usuarios.Find(id);

        if (usuario == null)
        {
            return null;
        }

        usuario.Nome = nome;
        usuario.Email = email;
        usuario.Cargo = cargo;
        usuario.Telefone = telefone;

        _context.SaveChanges();

        return usuario;
    }

    public bool SenhaConfere(int id, string senha)
    {
        var usuario = _context.Usuarios.Find(id);

        if (usuario == null || string.IsNullOrEmpty(usuario.SenhaHash))
        {
            return false;
        }

        return Criptografia.CompararHash(senha, usuario.SenhaHash);
    }

    public bool AlterarSenha(int id, string novaSenha)
    {
        var usuario = _context.Usuarios.Find(id);

        if (usuario == null)
        {
            return false;
        }

        usuario.SenhaHash = Criptografia.GerarHash(novaSenha);

        _context.SaveChanges();

        return true;
    }

    public bool AlterarPerfil(int id, string novoPerfil, int? idQuemAlterou)
    {
        var usuario = _context.Usuarios.Find(id);

        if (usuario == null)
        {
            return false;
        }

        usuario.PerfilAcesso = novoPerfil;

        _context.SaveChanges();

        return true;
    }

    public bool AlterarAtivo(int id, bool ativo, int? idQuemAlterou)
    {
        var usuario = _context.Usuarios.Find(id);

        if (usuario == null)
        {
            return false;
        }

        usuario.Ativo = ativo;

        _context.SaveChanges();

        return true;
    }

    public bool Excluir(int id, int? idQuemExcluiu)
    {
        var usuario = _context.Usuarios.Find(id);

        if (usuario == null)
        {
            return false;
        }

        using var transacao = _context.Database.BeginTransaction();

        usuario.Ativo = false;
        usuario.ProvedorLogin = ProvedorLoginExcluido;

        // Não altera mais o e-mail: a conta fica inativa (Ativo = false),
        // o login já é barrado por isso, e o endereço original continua
        // intacto na lista — antes virava "fulano@x.com#7.excluido" e
        // confundia a tela de Administração.

        usuario.SenhaHash = Criptografia.GerarHash(Guid.NewGuid().ToString("N"));

        _context.SaveChanges();
        transacao.Commit();

        return true;
    }

    public bool PossuiDependencias(int id)
    {
        return _context.Documentos.Any(d => d.IdUsuario == id)
            || _context.HistoricoAtividades.Any(h => h.IdUsuario == id)
            || _context.Validacaos.Any(v => v.IdRevisor == id);
    }
}