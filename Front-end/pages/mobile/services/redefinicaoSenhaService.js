// Recuperação de senha do mobile.
//
// Usa as mesmas rotas do desktop (RedefinicaoSenhaController):
//   POST /Usuario/esqueci-senha    -> envia um código de 6 dígitos por e-mail
//   POST /Usuario/redefinir-senha  -> troca a senha usando esse código
//
// As duas são públicas (não pedem token): quem esqueceu a senha não tem
// como estar autenticado.

import { apiRequest } from "./api";

export async function solicitarCodigo(email) {
  return apiRequest("/Usuario/esqueci-senha", {
    public: true,
    method: "POST",
    body: { email },
  });
}

export async function redefinirSenha(email, codigo, novaSenha) {
  return apiRequest("/Usuario/redefinir-senha", {
    public: true,
    method: "POST",
    body: { email, codigo, novaSenha },
  });
}

// O axios devolve mensagens diferentes conforme o erro:
//  - a API responde texto puro nas validações (ex.: "Código inválido ou expirado.")
//  - o ASP.NET devolve { errors: { campo: ["mensagem"] } } nas validações de DTO
export function mensagemDeErro(erro, padrao = "Não foi possível concluir. Tente novamente.") {
  const dados = erro?.response?.data;

  if (typeof dados === "string" && dados.trim()) {
    return dados.trim();
  }

  if (dados && typeof dados === "object") {
    const primeiroCampo = Object.values(dados.errors || {})[0];

    if (Array.isArray(primeiroCampo) && primeiroCampo[0]) {
      return String(primeiroCampo[0]);
    }

    if (typeof dados.title === "string" && dados.title.trim()) {
      return dados.title.trim();
    }
  }

  return erro?.message || padrao;
}
