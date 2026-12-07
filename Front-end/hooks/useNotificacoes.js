import { useCallback, useEffect, useRef, useState } from 'react';

const primeiro = (item, campos) => {
  const campo = campos.find((c) => item[c] !== undefined && item[c] !== null && item[c] !== '');
  return campo ? item[campo] : undefined;
};

const idDe = (item) => primeiro(item, ['id', '_id', 'protocolo', 'codigo']);

const FONTES = {
  documento: {
    kind: 'novoDocumento',
    campos: ['nome', 'document', 'name', 'titulo', 'arquivo', 'fileName']
  },
  atendimento: {
    kind: 'novoAtendimento',
    campos: ['titulo', 'assunto', 'cliente', 'nome', 'protocolo']
  }
};

function novosItens(lista, vistos, fonte) {
  const { kind, campos } = FONTES[fonte];
  const novos = [];
  lista.forEach((item) => {
    const id = idDe(item);
    if (id === undefined || vistos.has(id)) return;
    vistos.add(id);
    novos.push({
      id: `${fonte}-${id}`,
      kind,
      subject: String(primeiro(item, campos) ?? id),
      date: new Date(),
      read: false
    });
  });
  return novos;
}

export default function useNotificacoes(documentos, atendimentos, pronto = true) {
  const [notificacoes, setNotificacoes] = useState([]);
  const vistos = useRef(null);

  useEffect(() => {
    if (!pronto) {
      vistos.current = null;
      setNotificacoes((prev) => (prev.length ? [] : prev));
      return;
    }
    const docs = Array.isArray(documentos) ? documentos : [];
    const atends = Array.isArray(atendimentos) ? atendimentos : [];
    if (!vistos.current) {
      vistos.current = {
        documento: new Set(docs.map(idDe)),
        atendimento: new Set(atends.map(idDe))
      };
      return;
    }
    const novos = [
      ...novosItens(docs, vistos.current.documento, 'documento'),
      ...novosItens(atends, vistos.current.atendimento, 'atendimento')
    ];
    if (novos.length) setNotificacoes((prev) => [...novos.reverse(), ...prev]);
  }, [documentos, atendimentos, pronto]);

  const marcarTodas = useCallback(() => {
    setNotificacoes((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const marcarLida = useCallback((id) => {
    setNotificacoes((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const limpar = useCallback(() => setNotificacoes([]), []);

  return { notificacoes, marcarTodas, marcarLida, limpar };
}   