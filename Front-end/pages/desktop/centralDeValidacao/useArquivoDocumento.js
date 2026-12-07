import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { carregarArquivo } from '../../../services/documentoService';
import { mensagemErro } from '../../../services/api';

const CARREGANDO = { tipo: 'carregando', source: null, uri: null, erro: '' };

export default function useArquivoDocumento(id, formato) {
  const [arquivo, setArquivo] = useState(CARREGANDO);

  useEffect(() => {
    let ativo = true;
    let urlTemporaria = null;

    const liberar = () => {
      if (Platform.OS === 'web' && urlTemporaria) URL.revokeObjectURL(urlTemporaria);
      urlTemporaria = null;
    };

    if (id == null) {
      setArquivo({ ...CARREGANDO, tipo: 'indisponivel' });
      return undefined;
    }

    setArquivo(CARREGANDO);

    carregarArquivo(id, formato)
      .then((r) => {
        urlTemporaria = r.uri || null;
        if (!ativo) {
          liberar();
          return;
        }
        setArquivo({
          tipo: r.tipo,
          uri: r.uri || null,
          source: r.tipo === 'imagem' ? { uri: r.uri, headers: r.headers } : null,
          erro: '',
        });
      })
      .catch((erro) => {
        if (ativo) {
          setArquivo({
            ...CARREGANDO,
            tipo: 'erro',
            erro: mensagemErro(erro, 'Não foi possível carregar o arquivo.'),
          });
        }
      });

    return () => {
      ativo = false;
      liberar();
    };
  }, [id, formato]);

  return arquivo;
}