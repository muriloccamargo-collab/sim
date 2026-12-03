import api from "./api";
import { storage } from "./storage";

export async function login(email, senha) {
  const { data } = await api.post("/Usuario/login", { email, senha });
  await storage.set("token", data.token);
  await storage.set("usuario", JSON.stringify(data));
  return data;
}

export async function logout() {
  await storage.remove("token");
  await storage.remove("usuario");
  await storage.remove("lembrar");
}

export async function salvarLembrar(lembrar) {
  await storage.set("lembrar", lembrar ? "1" : "0");
}

export async function restaurarSessao() {
  const lembrar = await storage.get("lembrar");
  const token = await storage.get("token");
  const bruto = await storage.get("usuario");

  if (lembrar !== "1" || !token || !bruto) {
    await logout();
    return null;
  }

  try {
    const dados = JSON.parse(bruto);
    if (dados.expiraEm && new Date(dados.expiraEm) <= new Date()) {
      await logout();
      return null;
    }
    return dados;
  } catch (erro) {
    await logout();
    return null;
  }
}

export const registrar = (dados) =>
  api.post("/Usuario/registro", dados).then((r) => r.data);

export const meuPerfil = () => api.get("/Usuario/me").then((r) => r.data);

export const listarUsuarios = () => api.get("/Usuario").then((r) => r.data);

export const atualizarUsuario = (id, dados) =>
  api.put(`/Usuario/${id}`, dados).then((r) => r.data);

export const atualizarMeuPerfil = (dados) =>
  api.put("/Usuario/me", dados).then((r) => r.data);

export const alterarMinhaSenha = (senhaAtual, novaSenha) =>
  api.put("/Usuario/me/senha", { senhaAtual, novaSenha });

export const alterarPerfil = (id, perfilAcesso) =>
  api.put(`/Usuario/${id}/perfil`, { perfilAcesso });

export const reativarUsuario = (id) => api.put(`/Usuario/${id}/reativar`);

export const excluirUsuario = (id) => api.delete(`/Usuario/${id}`);