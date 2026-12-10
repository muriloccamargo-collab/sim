import {
  apiRequest,
  guardarToken,
  lerToken,
  removerToken,
} from "./api";

import { mensagemErro } from "../../../services/api";

import {
  usuarioParaMobile,
  usuariosParaMobile,
} from "./adaptador";

// ---------- Usuários ----------
// Rotas do backend do LabFlow: /api/Usuario/... (Controllers/UsuarioController.cs)

export async function cadastrarUsuario(dados) {
  return usuarioParaMobile(
    await apiRequest("/Usuario/registro", {
      method: "POST",
      public: true,
      body: JSON.stringify(dados),
    })
  );
}

export async function atualizarMeuTelefone(telefone) {
  return apiRequest("/Usuario/me/telefone", {
    method: "PUT",
    body: JSON.stringify({ telefone }),
  });
}

export async function fazerLogin(email, senha) {
  const resposta = await apiRequest("/Usuario/login", {
    method: "POST",
    public: true,
    body: JSON.stringify({ email, senha }),
  });

  // Mesmo token usado pelo app inteiro (o axios já o envia sozinho).
  if (resposta?.token) {
    await guardarToken(resposta.token);
  }

  return { ...resposta, ...usuarioParaMobile(resposta) };
}

export async function buscarMeuPerfil() {
  return usuarioParaMobile(await apiRequest("/Usuario/me"));
}

// Lista todos os usuários. Somente Administrador.
export async function listarUsuarios() {
  return usuariosParaMobile(await apiRequest("/Usuario"));
}

export async function buscarUsuario(id) {
  return usuarioParaMobile(await apiRequest(`/Usuario/${id}`));
}

export function alterarPerfilUsuario(id, perfilAcesso) {
  return apiRequest(`/Usuario/${id}/perfil`, {
    method: "PUT",
    body: JSON.stringify({ perfilAcesso }),
  });
}

// Inativa a conta sem apagar o histórico.
//
// O back-end recusa com 409 em dois casos e responde a razão em texto
// puro (Controllers/UsuarioController.cs, Excluir):
//   - "Este usuário já está desativado ou excluído."
//   - "Rebaixe o perfil do administrador antes de excluí-lo."
// Sem repassar essa mensagem, a tela só mostrava o erro genérico do axios
// ("Request failed with status code 409") e o 409 parecia um bug.
export async function excluirUsuario(id) {
  try {
    return await apiRequest(`/Usuario/${id}`, { method: "DELETE" });
  } catch (erro) {
    throw new Error(
      mensagemErro(erro, "Não foi possível inativar a conta.")
    );
  }
}

// Reativa uma conta inativa.
export async function reativarUsuario(id) {
  try {
    return await apiRequest(`/Usuario/${id}/reativar`, { method: "PUT" });
  } catch (erro) {
    throw new Error(
      mensagemErro(erro, "Não foi possível ativar a conta.")
    );
  }
}

// Cadastro administrativo persistente.
export async function cadastrarUsuarioAdmin(dados) {
  const novoUsuario = await cadastrarUsuario({
    nome: dados.nome,
    email: dados.email,
    senha: dados.senha,
    cargo: dados.cargo,
  });

  const id = novoUsuario?.idUsuario ?? novoUsuario?.id;

  if (!id) {
    throw new Error(
      "O usuário foi cadastrado, mas a API não retornou seu identificador."
    );
  }

  try {
    if (dados.perfilAcesso && dados.perfilAcesso !== "Funcionario") {
      await alterarPerfilUsuario(id, dados.perfilAcesso);
    }
  } catch (erro) {
    throw new Error(
      "O usuário foi salvo, mas não foi possível alterar seu perfil. " +
        "Ele permanece como Funcionário. " +
        (erro?.message || "")
    );
  }

  return novoUsuario;
}

export { lerToken, removerToken };
