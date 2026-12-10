import axios from "axios";
import { Platform } from "react-native";
import { storage } from "./storage";

// Endereço da API.
//
// Web (navegador): sempre localhost, a API roda na mesma máquina.
// Celular (Expo Go / build): precisa do IP da máquina na rede local, porque
// "localhost" no celular é o próprio celular. Cada um põe o seu IP no
// arquivo .env (que não vai para o git):
//
//     EXPO_PUBLIC_API_HOST=192.168.1.26
//
// Sem .env o app tenta o IP padrão abaixo, para não quebrar o build.
const IP_PADRAO = "192.168.1.26";

const HOST =
  Platform.OS === "web"
    ? "localhost"
    : process.env.EXPO_PUBLIC_API_HOST || IP_PADRAO;

const api = axios.create({
  baseURL: `http://${HOST}:5239/api`,
  // 10s era pouco: a extração de um documento (OCR + Groq) passa fácil
  // disso, e o app recebia "Network Error" mesmo com o arquivo já salvo
  // na API. Rotas que demoram mandam o seu próprio timeout.
  timeout: 120000,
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