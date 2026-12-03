// Camada única de consulta à API.
//
// Mesmo padrão usado no desktop (pages/desktop): cada tela não fala mais
// com o service diretamente nem espalha useFocusEffect + useState +
// try/catch. Ela chama um "caso de uso" daqui, que devolve dados já
// normalizados ({ documentos, pendentes, ... }) e lança Error com uma
// mensagem pronta para exibir.
//
// A cara mobile continua nas telas: nada aqui mexe em layout, estilo ou
// navegação.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

import {
  listarDocumentos,
  buscarDocumento,
  buscarExtracoes,
  buscarHistorico,
} from "./documentoService";

import {
  listarUsuarios,
  buscarMeuPerfil,
} from "./usuarioService";

import { listarValidacoesPendentes } from "./validacaoService";

// ---------------------------------------------------------------
// Utilitários
// ---------------------------------------------------------------

// A API às vezes devolve a lista embrulhada (paginada). Aceita todas as
// formas já tratadas nas telas, em um lugar só.
export function extrairLista(resposta) {
  if (Array.isArray(resposta)) return resposta;

  if (!resposta || typeof resposta !== "object") return [];

  return (
    resposta.documentos ||
    resposta.dados ||
    resposta.items ||
    resposta.itens ||
    resposta.result ||
    resposta.$values ||
    []
  );
}

export function extrairDocumentos(resposta) {
  return extrairLista(resposta);
}

export function extrairUsuarios(resposta) {
  return extrairLista(resposta);
}

function mensagemDeErro(falha, padrao) {
  if (!falha) return padrao;

  return falha.message || padrao;
}

// Executa uma consulta tratando erro e "ativo" (tela desmontada).
// Usado pelos casos de uso para não repetir try/catch.
async function executar(funcao, padrao, ativo) {
  try {
    const resposta = await funcao();

    if (ativo && !ativo()) {
      return null;
    }

    return resposta;
  } catch (falha) {
    console.warn(padrao, mensagemDeErro(falha, ""));

    throw new Error(mensagemDeErro(falha, padrao));
  }
}

// ---------------------------------------------------------------
// Casos de uso
// ---------------------------------------------------------------

// Documentos do usuário (lista paginada).
export async function carregarDocumentos({
  pagina = 1,
  tamanho = 100,
  status,
} = {}, ativo) {
  const resposta = await executar(
    () => listarDocumentos({ pagina, tamanho, status }),
    "Não foi possível carregar os documentos.",
    ativo
  );

  if (resposta === null) return null;

  return { documentos: extrairDocumentos(resposta) };
}

// Fila de revisão: exclusiva de Revisor/Administrador, então a falha é
// silenciosa (um Funcionário simplesmente não tem fila).
export async function carregarFilaRevisao(ativo) {
  try {
    const fila = await listarValidacoesPendentes();

    if (ativo && !ativo()) return null;

    return { pendentes: extrairLista(fila) };
  } catch {
    return { pendentes: [] };
  }
}

// Resumo do Dashboard: documentos + quantidade na fila.
export async function carregarResumoDashboard({ tamanho = 100 } = {}, ativo) {
  const documentos = await carregarDocumentos(
    { pagina: 1, tamanho },
    ativo
  );

  if (!documentos) return null;

  const fila = await carregarFilaRevisao(ativo);

  if (!fila) return null;

  return {
    documentos: documentos.documentos,
    pendentes: fila.pendentes.length,
  };
}

// Usuários cadastrados (somente Administrador).
export async function carregarUsuarios(ativo) {
  const resposta = await executar(
    () => listarUsuarios(),
    "Não foi possível carregar os usuários.",
    ativo
  );

  if (resposta === null) return null;

  return { usuarios: extrairUsuarios(resposta) };
}

// Perfil do usuário conectado, já sem os dois formatos de chave.
export async function carregarMeuPerfil(ativo) {
  const resposta = await executar(
    () => buscarMeuPerfil(),
    "Não foi possível carregar seu perfil.",
    ativo
  );

  if (resposta === null) return null;

  return {
    perfil: {
      nome: resposta?.nome ?? resposta?.Nome ?? "",
      email: resposta?.email ?? resposta?.Email ?? "",
      cargo: resposta?.cargo ?? resposta?.Cargo ?? "",
      telefone: resposta?.telefone ?? resposta?.Telefone ?? "",
      perfilAcesso:
        resposta?.perfilAcesso ?? resposta?.PerfilAcesso ?? "",
    },
  };
}

// Detalhe do documento + extração + histórico.
export async function carregarAnaliseDocumento(idDocumento, ativo) {
  if (!idDocumento) {
    throw new Error("Nenhum documento foi selecionado.");
  }

  const documento = await executar(
    () => buscarDocumento(idDocumento),
    "Não foi possível carregar o documento.",
    ativo
  );

  if (documento === null) return null;

  let extracoes = [];

  try {
    extracoes = extrairLista(
      await buscarExtracoes(idDocumento)
    );
  } catch {
    extracoes = [];
  }

  let historico = [];

  try {
    historico = extrairLista(
      await buscarHistorico(idDocumento)
    );
  } catch {
    historico = [];
  }

  if (ativo && !ativo()) return null;

  return {
    documento,
    extracao: extracoes[0] ?? null,
    historico,
  };
}

// ---------------------------------------------------------------
// Hook de consulta
// ---------------------------------------------------------------
//
// Substitui o trio useState(carregando/erro) + useFocusEffect espalhado
// nas telas:
//
//   const { dados, carregando, erro, recarregar } =
//     useConsulta(() => carregarResumoDashboard({ tamanho: 100 }), []);
//
// A consulta roda ao montar, ao ganhar foco (se a tela usar expo-router)
// e quando "recarregar" for chamado. Erros viram texto pronto para a tela.
export function useConsulta(consulta, dependencias = []) {
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [contador, setContador] = useState(0);

  useEffect(() => {
    let ativo = true;

    async function carregar() {
      setCarregando(true);
      setErro(null);

      try {
        const resultado = await consulta(() => ativo);

        if (ativo && resultado !== null) {
          setDados(resultado);
        }
      } catch (falha) {
        if (ativo) {
          setErro(
            mensagemDeErro(
              falha,
              "Não foi possível carregar os dados."
            )
          );
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregar();

    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contador, ...dependencias]);

  return {
    dados,
    carregando,
    erro,
    recarregar: () => setContador((valor) => valor + 1),
  };
}

// Leitura da sessão (usada onde a tela só precisa saber se há token).
export async function temSessaoAtiva() {
  const token = await AsyncStorage.getItem("@labflow/token");

  return Boolean(token);
}
