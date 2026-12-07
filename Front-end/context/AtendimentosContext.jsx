import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { atendimentosApi } from '../services/atendimentosApi';

const AtendimentosContext = createContext(null);

export function AtendimentosProvider({ children }) {
  const [atendimentos, setAtendimentos] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);

  const carregar = useCallback(async () => {
    try {
      setCarregando(true);
      setErro(null);
      const lista = await atendimentosApi.listar();
      setAtendimentos(lista);
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }, []);

  const limpar = useCallback(() => {
    setAtendimentos([]);
    setErro(null);
    setCarregando(false);
  }, []);

  const sincronizar = useCallback((atualizado) => {
    setAtendimentos((prev) =>
      prev.some((item) => item.id === atualizado.id)
        ? prev.map((item) => (item.id === atualizado.id ? { ...item, ...atualizado } : item))
        : [atualizado, ...prev]
    );
  }, []);

  const adicionar = useCallback(
    async (dados) => {
      const criado = await atendimentosApi.criar(dados);
      sincronizar(criado);
      return criado;
    },
    [sincronizar]
  );

  const buscar = useCallback(
    async (id) => {
      const detalhe = await atendimentosApi.obter(id);
      sincronizar(detalhe);
      return detalhe;
    },
    [sincronizar]
  );

  const atualizarStatus = useCallback(
    async (id, status) => {
      const atualizado = await atendimentosApi.atualizarStatus(id, status);
      sincronizar(atualizado);
      return atualizado;
    },
    [sincronizar]
  );

  const value = useMemo(
    () => ({
      atendimentos,
      carregando,
      erro,
      recarregar: carregar,
      limpar,
      adicionar,
      buscar,
      atualizarStatus,  
    }),
    [atendimentos, carregando, erro, carregar, limpar, adicionar, buscar, atualizarStatus]
  );

  return <AtendimentosContext.Provider value={value}>{children}</AtendimentosContext.Provider>;
}

export function useAtendimentos() {
  const ctx = useContext(AtendimentosContext);
  if (!ctx) throw new Error('useAtendimentos precisa estar dentro de AtendimentosProvider');
  return ctx;
}