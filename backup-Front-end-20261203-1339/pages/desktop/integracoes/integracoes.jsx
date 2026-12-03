import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Modal } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { usePreferences, useThemedStyles } from '../../../context/PreferencesContext';
import MenuGlobal from '../../../Components/MenuGlobal/MenuGlobal';
import { createStyles } from './integracoesStyle';

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5239';
const INTERVALO_ATUALIZACAO = 15000;

function useIntegracoes() {
  const [integracoes, setIntegracoes] = useState(null);

  useEffect(() => {
    let ativo = true;

    async function carregar() {
      try {
        const resposta = await fetch(`${API_URL}/api/Integracao`);
        if (!resposta.ok) throw new Error();
        const dados = await resposta.json();
        if (ativo) {
          setIntegracoes(
            dados.map((item) => ({
              id: item.nome,
              nome: item.nome,
              icone: 'office-building',
              cor: '#1B7A6E',
              conectado: true,
              descricao: 'Empresa identificada nos documentos lidos',
              sync: new Date(item.ultimaSincronizacao).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }),
            }))
          );
        }
      } catch {
        if (ativo) setIntegracoes((anteriores) => anteriores ?? []);
      }
    }

    carregar();
    const intervalo = setInterval(carregar, INTERVALO_ATUALIZACAO);

    return () => {
      ativo = false;
      clearInterval(intervalo);
    };
  }, []);

  return integracoes;
}

const STATUS_OPCOES = ['Conectado', 'Desconectado'];
const EMPTY_FILTERS = { status: [] };

function FilterChip({ label, selected, onPress }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipSelected]} accessibilityRole="button">
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export default function Integracoes({ activeMenu = 'integracoes', onNavigate }) {
  const { colors } = usePreferences();
  const styles = useThemedStyles(createStyles);

  const integracoes = useIntegracoes();

  const [busca, setBusca] = useState('');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);

  const activeFiltersCount = filters.status.length;

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return (integracoes ?? []).filter((item) => {
      if (filters.status.length && !filters.status.includes(item.conectado ? 'Conectado' : 'Desconectado')) return false;
      if (!termo) return true;
      return (
        item.nome.toLowerCase().includes(termo) ||
        item.descricao.toLowerCase().includes(termo)
      );
    });
  }, [busca, filters, integracoes]);

  const linhas = useMemo(() => {
    const resultado = [];
    for (let i = 0; i < lista.length; i += 3) {
      const grupo = lista.slice(i, i + 3);
      while (grupo.length < 3) grupo.push(null);
      resultado.push(grupo);
    }
    return resultado;
  }, [lista]);

  function openFilter() {
    setDraft(filters);
    setFilterOpen(true);
  }

  function toggleDraft(field, value) {
    setDraft((prev) => ({
      ...prev,
      [field]: prev[field].includes(value) ? prev[field].filter((v) => v !== value) : [...prev[field], value],
    }));
  }

  function applyFilters() {
    setFilters(draft);
    setFilterOpen(false);
  }

  function clearFilters() {
    setDraft(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setFilterOpen(false);
  }

  return (
    <View style={styles.container}>
      <MenuGlobal activeMenu={activeMenu} onNavigate={onNavigate} />

      <ScrollView
        style={styles.conteudo}
        contentContainerStyle={styles.conteudoInterno}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.cabecalho}>
          <View style={styles.tituloLinha}>
            <MaterialCommunityIcons name="power-plug-outline" size={28} color={colors.text} />
            <Text style={styles.titulo}>Integrações Corporativas</Text>
          </View>
          <Text style={styles.subtitulo}>Conecte o LabFlow aos sistemas da sua instituição</Text>
        </View>

        <View style={styles.toolbar}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={colors.text} />
            <TextInput
              style={styles.searchInput}
              placeholder="Pesquisar integração..."
              placeholderTextColor={colors.textMuted}
              value={busca}
              onChangeText={setBusca}
            />
          </View>

          <Pressable style={styles.filterButton} onPress={openFilter} accessibilityRole="button" accessibilityLabel="Filtrar">
            <Ionicons name="funnel-outline" size={20} color={colors.text} />
            {activeFiltersCount > 0 && (
              <View style={styles.filterBadge}>
                <Text style={styles.filterBadgeText}>{activeFiltersCount}</Text>
              </View>
            )}
          </Pressable>
        </View>

        <View style={styles.grade}>
          {linhas.map((linha, indice) => (
            <View key={indice} style={styles.linhaCards}>
              {linha.map((item, pos) =>
                item === null ? (
                  <View key={`vazio-${pos}`} style={styles.cardVazio} />
                ) : (
                  <View key={item.id} style={styles.card}>
                    <View style={styles.cardTopo}>
                      <View style={styles.logoLinha}>
                        <MaterialCommunityIcons name={item.icone} size={38} color={item.cor} />
                        <Text style={styles.nomeIntegracao}>{item.nome}</Text>
                      </View>
                      <View
                        style={[
                          styles.selo,
                          item.conectado ? styles.seloConectado : styles.seloDesconectado,
                        ]}
                      >
                        <View
                          style={[
                            styles.seloPonto,
                            item.conectado ? styles.seloPontoConectado : styles.seloPontoDesconectado,
                          ]}
                        />
                        <Text
                          style={[
                            styles.seloTexto,
                            item.conectado ? styles.seloTextoConectado : styles.seloTextoDesconectado,
                          ]}
                        >
                          {item.conectado ? 'Conectado' : 'Desconectado'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.linhaInfo}>
                      <MaterialCommunityIcons name="plus" size={16} color={colors.text} />
                      <Text style={styles.textoInfo}>{item.descricao}</Text>
                    </View>

                    {item.sync && (
                      <View style={styles.linhaInfo}>
                        <MaterialCommunityIcons name="sync" size={16} color={colors.text} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.rotuloSync}>Última sincronização</Text>
                          <Text style={styles.dataSync}>{item.sync}</Text>
                        </View>
                      </View>
                    )}
                  </View>
                )
              )}
            </View>
          ))}
        </View>

        {integracoes && lista.length === 0 && (
          <View style={styles.vazio}>
            <MaterialCommunityIcons name="power-plug-off-outline" size={40} color={colors.textMuted} />
            <Text style={styles.textoVazio}>Nenhuma integração encontrada</Text>
          </View>
        )}
      </ScrollView>

      <Modal visible={filterOpen} transparent animationType="fade" onRequestClose={() => setFilterOpen(false)}>
        <Pressable style={styles.filterOverlay} onPress={() => setFilterOpen(false)}>
          <Pressable style={styles.filterPanel} onPress={() => { }}>
            <View style={styles.filterHeader}>
              <Text style={styles.filterTitle}>Filtrar integrações</Text>
              <Pressable onPress={() => setFilterOpen(false)} accessibilityLabel="Fechar">
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>
            <Text style={styles.filterLabel}>Status</Text>
            <View style={styles.chipsRow}>
              {STATUS_OPCOES.map((s) => (
                <FilterChip key={s} label={s} selected={draft.status.includes(s)} onPress={() => toggleDraft('status', s)} />
              ))}
            </View>
            <View style={styles.filterActions}>
              <Pressable style={styles.filterClear} onPress={clearFilters}>
                <Text style={styles.filterClearText}>Limpar</Text>
              </Pressable>
              <Pressable style={styles.filterApply} onPress={applyFilters}>
                <Text style={styles.filterApplyText}>Aplicar</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}