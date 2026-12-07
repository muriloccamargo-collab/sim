import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, Pressable, ScrollView, TextInput, Modal, ActivityIndicator, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePreferences, useThemedStyles } from '../../../context/PreferencesContext';
import MenuGlobal from '../../../Components/MenuGlobal/MenuGlobal';
import { DocumentViewer } from '../analiseDeDocumentos/analiseDeDocumentos';
import { obterValidacao, salvarValidacao, carregarArquivo } from '../../../services/documentoService';
import { mensagemErro } from '../../../services/api';
import { createStyles } from './centralDeValidacaoStyle';

const ZOOM_MIN = 50;
const ZOOM_MAX = 300;
const ZOOM_STEP = 25;


function rotulo(chave) {
  const texto = String(chave)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function iconePorChave(chave) {
  const k = String(chave).toLowerCase();
  if (/cnpj|cpf|inscri/.test(k)) return 'scan-outline';
  if (/empresa|razao|emitente|fornecedor|destinat|cliente|institu/.test(k)) return 'business-outline';
  if (/data|emiss|vencim|entrada/.test(k)) return 'calendar-outline';
  if (/valor|total|preco|preço|montante/.test(k)) return 'pricetag-outline';
  if (/numero|número|nf|codigo|código|serie|série/.test(k)) return 'keypad-outline';
  if (/vigencia|vigência|prazo|periodo|período/.test(k)) return 'time-outline';
  if (/nome|paciente|pessoa|respons/.test(k)) return 'person-outline';
  return 'document-text-outline';
}

function paraTexto(v) {
  if (v === null || v === undefined) return '';
  if (Array.isArray(v)) {
    return v
      .map((item) =>
        item && typeof item === 'object'
          ? Object.entries(item)
              .map(([k, x]) => `${rotulo(k)}: ${paraTexto(x)}`)
              .join(', ')
          : String(item)
      )
      .join(' | ');
  }
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function normalizarConfianca(c, padrao) {
  const n = Number(c);
  if (!Number.isFinite(n)) return padrao;
  return Math.round(n <= 1 ? n * 100 : n);
}

function achatar(obj, confiancaGeral, caminho = [], saida = []) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return saida;

  Object.entries(obj).forEach(([chave, valor]) => {
    const path = [...caminho, chave];
    const ehObjeto = valor && typeof valor === 'object' && !Array.isArray(valor);

    if (ehObjeto && ('valor' in valor || 'value' in valor)) {
      const bruto = 'valor' in valor ? valor.valor : valor.value;
      saida.push({
        key: path.join('.'),
        path,
        embrulhado: 'valor' in valor ? 'valor' : 'value',
        label: caminho.length ? chave : rotulo(chave),
        icon: iconePorChave(chave),
        confianca: normalizarConfianca(valor.confianca ?? valor.confidence, confiancaGeral),
        original: paraTexto(bruto),
      });
    } else if (ehObjeto) {
      achatar(valor, confiancaGeral, path, saida);
    } else {
      saida.push({
        key: path.join('.'),
        path,
        embrulhado: null,
        label: caminho.length ? chave : rotulo(chave),
        icon: iconePorChave(chave),
        confianca: confiancaGeral,
        original: paraTexto(valor),
      });
    }
  });

  return saida;
}

function aplicarValores(dadosOriginais, campos, valores) {
  const novo = JSON.parse(JSON.stringify(dadosOriginais || {}));

  campos.forEach((campo) => {
    if (!campo.path) return;
    const atual = valores[campo.key];
    if (atual === campo.original) return;

    let alvo = novo;
    for (let i = 0; i < campo.path.length - 1; i++) alvo = alvo[campo.path[i]];
    const ultima = campo.path[campo.path.length - 1];

    if (campo.embrulhado) {
      if (!alvo[ultima] || typeof alvo[ultima] !== 'object') alvo[ultima] = {};
      alvo[ultima][campo.embrulhado] = atual;
    }
    else alvo[ultima] = atual;
  });

  return novo;
}


function pegar(folhas, re, preferir) {
  const preenchidas = folhas.filter((f) => {
    const ultima = String(f.path[f.path.length - 1]).toLowerCase();
    return re.test(ultima) && f.original && f.original !== '—';
  });
  const preferida = preferir ? preenchidas.find((f) => preferir.test(f.key.toLowerCase())) : null;
  return preferida || preenchidas[0] || null;
}

const EMITENTE = /emitente|empresa|fornecedor|remetente/;

const DEFINICOES = [
  { key: 'empresa', label: 'Empresa', icon: 'business-outline', achar: (f) => pegar(f, /^nome$|^razao/, EMITENTE) },
  { key: 'cnpj', label: 'CNPJ', icon: 'scan-outline', achar: (f) => pegar(f, /^cnpj$/, EMITENTE) },
  { key: 'data', label: 'Data de entrada', icon: 'calendar-outline', padrao: 'data_saida', achar: (f) => pegar(f, /^data_?entrada$/) || pegar(f, /^data_?emissao$/) || pegar(f, /^data_?saida$/) },
  { key: 'modelo', label: 'Modelo de Documento', icon: 'document-text-outline', achar: (f) => pegar(f, /^tipo_?documento$|^modelo$/) },
  { key: 'numero', label: 'Número do Contrato', icon: 'keypad-outline', achar: (f) => pegar(f, /^numero_?documento$|^numero$|^numero_?contrato$/) },
  { key: 'vigencia', label: 'Vigência', icon: 'time-outline', padrao: 'vigencia', achar: (f) => pegar(f, /^vigencia$|^validade$|^prazo$/) },
  { key: 'valor', label: 'Valor', icon: 'pricetag-outline', achar: (f) => pegar(f, /^valor_?total$|^valor$/) },
];

function montarCampos(dados, confiancaGeral) {
  const folhas = achatar(dados, confiancaGeral);
  return DEFINICOES.map((d) => {
    const f = d.achar(folhas);
    return {
      key: d.key,
      label: d.label,
      icon: d.icon,
      confianca: f ? f.confianca : confiancaGeral,
      original: f ? f.original : '',
      path: f ? f.path : d.padrao ? [d.padrao] : null,
      embrulhado: f ? f.embrulhado : d.padrao ? 'valor' : null,
    };
  });
}

function CampoLinha({ campo, valor, editando, onChange, ultimo }) {
  const { colors } = usePreferences();
  const styles = useThemedStyles(createStyles);
  const nivel = campo.confianca >= 100 ? 'alta' : campo.confianca >= 80 ? 'media' : 'baixa';
  const badgeStyle = [styles.badgeConf, styles[`badgeConf_${nivel}`]];
  const textStyle = [styles.badgeConfTexto, styles[`badgeConfTexto_${nivel}`]];

  return (
    <View style={[styles.campo, !ultimo && styles.campoLinha]}>
      <View style={styles.campoIcone}>
        <Ionicons name={campo.icon} size={22} color={colors.onPrimary} />
      </View>
      <View style={styles.campoTextos}>
        <Text style={styles.campoLabel}>{campo.label}</Text>
        {editando ? (
          <TextInput style={styles.campoInput} value={valor} onChangeText={onChange} />
        ) : (
          <Text style={styles.campoValor} numberOfLines={1}>{valor || 'Não identificado'}</Text>
        )}
      </View>
      {!!campo.original && (
        <View style={badgeStyle}>
          <Text style={textStyle}>{campo.confianca}%</Text>
        </View>
      )}
    </View>
  );
}

export default function CentralDeValidacao({
  activeMenu = 'documentos',
  onNavigate,
  doc,
  previewSource,
  onBack,
  onSave,
  onDelete,
}) {
  const { colors } = usePreferences();
  const styles = useThemedStyles(createStyles);
  const base = doc || {};

  const [dadosOriginais, setDadosOriginais] = useState(null);
  const [confiancaGeral, setConfiancaGeral] = useState(base.confianca || 0);
  const [valores, setValores] = useState({});
  const [arquivo, setArquivo] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [editando, setEditando] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [tela, setTela] = useState(false);
  const [confirmarExclusao, setConfirmarExclusao] = useState(false);

  useEffect(() => {
    if (!doc || doc.id == null) {
      setCarregando(false);
      return undefined;
    }

    let ativo = true;
    let urlCriada = null;
    setCarregando(true);
    setErro('');

    Promise.allSettled([obterValidacao(doc.id), carregarArquivo(doc.id, doc.formato)]).then(
      ([resValidacao, resArquivo]) => {
        if (!ativo) return;

        if (resValidacao.status === 'fulfilled') {
          const v = resValidacao.value || {};
          const geral = Math.round(Number(v.nivelConfianca) || doc.confianca || 0);
          const dados = v.dados && typeof v.dados === 'object' ? v.dados : {};
          const lista = montarCampos(dados, geral);

          setConfiancaGeral(geral);
          setDadosOriginais(dados);
          setValores(Object.fromEntries(lista.map((c) => [c.key, c.original])));
          if (lista.every((c) => !c.original)) setErro('Nenhuma informação foi extraída deste documento.');
        } else {
          setErro(mensagemErro(resValidacao.reason, 'Não foi possível carregar os dados extraídos.'));
        }

        if (resArquivo.status === 'fulfilled') {
          const a = resArquivo.value;
          if (Platform.OS === 'web' && a?.uri?.startsWith('blob:')) urlCriada = a.uri;
          setArquivo(a);
        }

        setCarregando(false);
      }
    );

    return () => {
      ativo = false;
      if (urlCriada && typeof URL !== 'undefined') URL.revokeObjectURL(urlCriada);
    };
  }, [doc]);

  const campos = useMemo(() => montarCampos(dadosOriginais, confiancaGeral), [dadosOriginais, confiancaGeral]);

  const nome = base.nome || '';
  const tipo = base.tipo || 'Documento';
  const data = base.data || '';
  const status = base.status || 'Revisão';

  const empresa = valores.empresa || '';

  const source =
    previewSource ||
    (arquivo && arquivo.uri ? { uri: arquivo.uri, headers: arquivo.headers } : null) ||
    base.imagem ||
    (base.previewUri ? { uri: base.previewUri } : null);

  const previewDoc = useMemo(() => ({ ...base }), [base]);

  const baixas = campos.filter((c) => c.original && c.confianca < 80);

  const atualizar = (key, texto) => {
    setValores((prev) => ({ ...prev, [key]: texto }));
  };

  const salvar = async () => {
    setEditando(false);
    if (!doc || doc.id == null) return;

    try {
      const dadosNovos = aplicarValores(dadosOriginais, campos, valores);
      await salvarValidacao(doc.id, dadosNovos);
      setErro('');
      if (onSave) onSave(doc, { status: 'Conclusão', data: base.data });
    } catch (e) {
      const detalhe = typeof e?.response?.data === 'string' ? e.response.data : null;
      setErro(detalhe || mensagemErro(e, 'Não foi possível salvar a validação.'));
    }
  };

  const excluir = () => {
    setConfirmarExclusao(false);
    if (onDelete) onDelete(doc);
  };

  const statusEstilo =
    status === 'Conclusão'
      ? [styles.statusConclusao, styles.statusConclusaoTexto]
      : status === 'Erro'
        ? [styles.statusErro, styles.statusErroTexto]
        : [styles.statusRevisao, styles.statusRevisaoTexto];

  const subtitulo = [tipo, data, empresa].filter(Boolean).join(' • ');

  const renderPreview = (baseWidth, frameStyle) => {
    if (carregando) {
      return (
        <View style={[frameStyle, { alignItems: 'center', justifyContent: 'center' }]}>
          <ActivityIndicator size="large" color={colors.cta} />
        </View>
      );
    }
    return (
      <DocumentViewer
        doc={previewDoc}
        source={source}
        zoom={zoom}
        baseWidth={baseWidth}
        frameStyle={frameStyle}
      />
    );
  };

  return (
    <View style={styles.container}>
      <MenuGlobal activeMenu={activeMenu} onNavigate={onNavigate} />
      <ScrollView style={styles.main} contentContainerStyle={styles.mainContent} showsVerticalScrollIndicator={false}>
        <Pressable
          style={({ hovered }) => [styles.botaoVoltar, hovered && styles.botaoVoltarHover]}
          onPress={onBack}
          accessibilityLabel="Voltar"
        >
          <Ionicons name="arrow-back-outline" size={18} color={colors.onPrimary} />
        </Pressable>

        <View style={styles.titleRow}>
          <Ionicons name="shield-checkmark-outline" size={32} color={colors.text} style={styles.titleIcon} />
          <Text style={styles.title}>Central de Validação</Text>
        </View>
        <Text style={styles.subtitle}>Revise e aprove as informações extraídas pela IA.</Text>

        <View style={styles.card}>
          <View style={styles.cardCabecalho}>
            <Ionicons name="document-text-outline" size={34} color={colors.text} />
            <View style={styles.cardCabecalhoTextos}>
              <Text style={styles.docNome}>{nome}</Text>
              <Text style={styles.docSub}>{subtitulo}</Text>
            </View>
            <View style={[styles.status, statusEstilo[0]]}>
              <Text style={[styles.statusTexto, statusEstilo[1]]}>{status}</Text>
            </View>
          </View>

          <View style={styles.corpo}>
            <View style={styles.colunaEsquerda}>
              {renderPreview(360, styles.previa)}

              <View style={styles.barraZoom}>
                <Ionicons name="search-outline" size={22} color={colors.onPrimary} />
                <View style={styles.zoomControles}>
                  <Pressable
                    onPress={() => setZoom((z) => Math.max(ZOOM_MIN, z - ZOOM_STEP))}
                    style={styles.zoomBotao}
                    accessibilityLabel="Diminuir zoom"
                  >
                    <Ionicons name="remove-outline" size={16} color={colors.onPrimary} />
                  </Pressable>
                  <Pressable onPress={() => setZoom(100)} accessibilityLabel="Voltar o zoom para 100%">
                    <Text style={styles.zoomTexto}>{zoom}%</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setZoom((z) => Math.min(ZOOM_MAX, z + ZOOM_STEP))}
                    style={styles.zoomBotao}
                    accessibilityLabel="Aumentar zoom"
                  >
                    <Ionicons name="add-outline" size={16} color={colors.onPrimary} />
                  </Pressable>
                </View>
                <Pressable onPress={() => setTela(true)} accessibilityLabel="Tela cheia">
                  <Ionicons name="expand-outline" size={22} color={colors.onPrimary} />
                </Pressable>
              </View>

              <View style={styles.acoes}>
                <Pressable
                  onPress={() => setEditando(!editando)}
                  style={({ hovered }) => [styles.acao, (hovered || editando) && styles.acaoAtiva]}
                >
                  <Ionicons name="create-outline" size={16} color={colors.cta} />
                  <Text style={styles.acaoTexto}>Editar</Text>
                </Pressable>
                <Pressable
                  onPress={() => setConfirmarExclusao(true)}
                  style={({ hovered }) => [styles.acao, hovered && styles.acaoAtiva]}
                >
                  <Ionicons name="trash-outline" size={16} color={colors.cta} />
                  <Text style={styles.acaoTexto}>Deletar</Text>
                </Pressable>
                <Pressable onPress={salvar} style={({ hovered }) => [styles.acao, hovered && styles.acaoAtiva]}>
                  <Ionicons name="save-outline" size={16} color={colors.cta} />
                  <Text style={styles.acaoTexto}>Salvar</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.painel}>
              <View style={styles.painelTitulo}>
                <Ionicons name="information-circle-outline" size={28} color={colors.onPrimary} />
                <Text style={styles.painelTituloTexto}>Informações Extraídas</Text>
              </View>

              <View style={styles.painelLista}>
                {carregando ? (
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                ) : (
                  campos.map((campo, i) => (
                    <CampoLinha
                      key={campo.key}
                      campo={campo}
                      valor={valores[campo.key]}
                      editando={editando && !!campo.path}
                      onChange={(texto) => atualizar(campo.key, texto)}
                      ultimo={i === campos.length - 1}
                    />
                  ))
                )}
              </View>

              {(baixas.length > 0 || !!erro) && (
                <View style={styles.atencao}>
                  <View style={styles.atencaoTitulo}>
                    <Ionicons name="alert-circle-outline" size={24} color={colors.text} />
                    <Text style={styles.atencaoTituloTexto}>Atenção</Text>
                  </View>
                  {!!erro && <Text style={styles.atencaoTexto}>{erro}</Text>}
                  {baixas.map((c) => (
                    <Text key={c.key} style={styles.atencaoTexto}>
                      {`O campo ${c.label} apresentou baixa confiança (${c.confianca}%).`}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal visible={tela} transparent animationType="fade" onRequestClose={() => setTela(false)}>
        <Pressable style={styles.overlay} onPress={() => setTela(false)}>
          <Pressable style={styles.telaCheia} onPress={() => {}}>
            <View style={styles.telaCheiaCabecalho}>
              <Text style={styles.telaCheiaNome} numberOfLines={1}>{nome}</Text>
              <Pressable onPress={() => setTela(false)} accessibilityLabel="Fechar">
                <Ionicons name="close" size={22} color={colors.onPrimary} />
              </Pressable>
            </View>
            <View style={styles.telaCheiaCorpo}>
              {renderPreview(520, styles.telaCheiaFrame)}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={confirmarExclusao} transparent animationType="fade" onRequestClose={() => setConfirmarExclusao(false)}>
        <Pressable style={styles.overlay} onPress={() => setConfirmarExclusao(false)}>
          <Pressable style={styles.confirmacao} onPress={() => {}}>
            <Ionicons name="trash-outline" size={32} color={colors.cta} />
            <Text style={styles.confirmacaoTitulo}>Deletar documento?</Text>
            <Text style={styles.confirmacaoTexto}>{`${nome} será removido. Essa ação não pode ser desfeita.`}</Text>
            <View style={styles.confirmacaoAcoes}>
              <Pressable style={styles.confirmacaoCancelar} onPress={() => setConfirmarExclusao(false)}>
                <Text style={styles.confirmacaoCancelarTexto}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.confirmacaoConfirmar} onPress={excluir}>
                <Text style={styles.confirmacaoConfirmarTexto}>Deletar</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}