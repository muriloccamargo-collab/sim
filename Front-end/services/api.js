import axios from "axios";
import { Platform } from "react-native";
import { storage } from "./storage";

const HOST = Platform.OS === "web" ? "localhost" : "SEU_IP_AQUI";

const api = axios.create({
  baseURL: `http://${HOST}:5239/api`,
  timeout: 10000,
});

let aoExpirarSessao = null;

export const registrarAoExpirarSessao = (funcao) => {
  aoExpirarSessao = funcao;
};

api.interceptors.request.use(async (config) => {
  const token = await storage.get("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (resposta) => resposta,
  async (erro) => {
    const status = erro?.response?.status;
    const url = erro?.config?.url || "";
    if (status === 401 && !url.includes("/Usuario/login")) {
      await storage.remove("token");
      await storage.remove("usuario");
      if (aoExpirarSessao) aoExpirarSessao();
    }
    return Promise.reject(erro);
  }
);

export const mensagemErro = (erro, padrao = "Erro ao conectar com o servidor.") => {
  const data = erro?.response?.data;
  if (typeof data === "string" && data) return data;
  if (data?.errors) {
    const primeira = Object.values(data.errors).flat()[0];
    if (primeira) return primeira;
  }
  if (data?.erro) return data.erro;
  if (data?.title) return data.title;
  if (data?.message) return data.message;
  return padrao;
};

export { api };
export default api;