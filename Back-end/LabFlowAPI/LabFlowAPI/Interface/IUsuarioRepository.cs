using LabFlowAPI.Models;

namespace LabFlowAPI.Interface;

public interface IUsuarioRepository
{
    /// Cadastra o usuário gravando a senha como hash (BCrypt)
    void Cadastrar(Usuario novoUsuario, string senha);

    bool EmailExiste(string email);

    /// True se outro usuário (diferente de idIgnorar) já usa o e-mail.
    bool EmailExisteParaOutro(string email, int idIgnorar);

    Usuario? BuscarPorId(int id);

    /// Retorna o usuário com o e-mail informado, ou null se não existir.
    Usuario? BuscarPorEmail(string email);

    /// Retorna o usuário se o email existir, estiver ativo e a senha conferir.
    Usuario? BuscarPorEmailESenha(string email, string senha);

    List<Usuario> Listar();

    /// Atualiza nome, e-mail, cargo e telefone. Retorna null se o usuário não existir.
    Usuario? AtualizarDados(int id, string nome, string email, string? cargo, string? telefone);

    /// True se a senha informada confere com a senha atual do usuário.
    bool SenhaConfere(int id, string senha);

    /// Grava a nova senha como hash. Retorna false se o usuário não existir.
    bool AlterarSenha(int id, string novaSenha);

    /// Retorna false se o usuário não existir
    bool AlterarPerfil(int id, string novoPerfil, int? idQuemAlterou);

    //Ativa ou desativa o acesso. Retorna false se o usuário não existir.
    bool AlterarAtivo(int id, bool ativo, int? idQuemAlterou);

    /// <summary>
    /// Soft delete: desativa o acesso, inutiliza a senha e libera o e-mail para um novo
    /// cadastro. Nenhuma linha é apagada — documentos, extrações, validações e histórico
    /// continuam no banco. Retorna false se o usuário não existir.
    /// </summary>
    bool Excluir(int id, int? idQuemExcluiu);

    /// <summary>True se o usuário é dono de documento, aparece no histórico ou revisou alguma validação.</summary>
    bool PossuiDependencias(int id);
}