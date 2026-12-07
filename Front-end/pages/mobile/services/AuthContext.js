import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  fazerLogin,
  buscarMeuPerfil,
  lerToken,
  removerToken,
} from "./usuarioService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(true);

  // Recupera a sessão ao abrir o aplicativo (mesmo token do desktop).
  useEffect(() => {
    async function restaurarSessao() {
      try {
        const token = await lerToken();

        if (token) {
          const perfil = await buscarMeuPerfil();

          setUsuario({
            idUsuario: perfil.idUsuario,
            nome: perfil.nome,
            email: perfil.email,
            cargo: perfil.cargo,
            telefone: perfil.telefone,
            perfilAcesso: perfil.perfilAcesso,
            ativo: perfil.ativo,
          });
        }
      } catch (erro) {
        // Token vencido, usuário desativado ou API fora do ar:
        // a sessão local deixa de valer e a tela de login aparece.
        console.warn("Sessão não restaurada:", erro.message);
        await removerToken();
        setUsuario(null);
      } finally {
        setCarregando(false);
      }
    }

    restaurarSessao();
  }, []);

  // O login já guarda o token no storage do app (services/usuarioService.js).
  async function entrar(email, senha) {
    const resposta = await fazerLogin(email, senha);

    setUsuario({
      idUsuario: resposta.idUsuario,
      nome: resposta.nome,
      email: resposta.email,
      cargo: resposta.cargo,
      perfilAcesso: resposta.perfilAcesso,
    });

    return resposta;
  }

  async function sair() {
    await removerToken();
    setUsuario(null);
  }

  return (
    <AuthContext.Provider value={{ usuario, carregando, entrar, sair }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
