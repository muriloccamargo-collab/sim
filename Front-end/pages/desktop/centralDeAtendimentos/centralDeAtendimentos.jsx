import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Modal, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePreferences, useThemedStyles } from '../../../context/PreferencesContext';
import { useAtendimentos } from '../../../context/AtendimentosContext';
import { createStyles } from './centralDeAtendimentosStyle';
import MenuGlobal from '../../../Components/MenuGlobal/MenuGlobal';

const PAGE_SIZE = 10;

const TIPOS = ['Suporte', 'Validação', 'Integração', 'Relatório', 'Documento'];
const PRIORIDADES = ['alta', 'media', 'baixa'];
const PRIORIDADE_LABEL = { alta: 'Alta', media: 'Média', baixa: 'Baixa' };
const EMPTY_FILTERS = { tipos: [], prioridades: [] };

function formatarData(valor) {
  if (!valor) return '—';
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return String(valor);
  return d.toLocaleDateString('pt-BR');
}

function getPageItems(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const items = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) items.push('ellipsis-start');
  for (let n = start; n <= end; n += 1) items.push(n);
  if (end < total - 1) items.push('ellipsis-end');
  items.push(total);
  return items;
}

function PriorityBadge({ prioridade }) {
  const styles = useThemedStyles(createStyles);
  const variants = {
    alta: [styles.badgeAlta, styles.badgeAltaText],
    media: [styles.badgeMedia, styles.badgeMediaText],
    baixa: [styles.badgeBaixa, styles.badgeBaixaText],
  };
  const [badgeStyle, textStyle] = variants[prioridade] || variants.media;
  return (
    <View style={[styles.badge, badgeStyle]}>
      <Text style={[styles.badgeText, textStyle]}>{PRIORIDADE_LABEL[prioridade] || prioridade}</Text>
    </View>
  );
}

function AtendimentoRow({ item, onActions, onOpen }) {
  const { colors } = usePreferences();
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      onPress={() => onOpen(item)}
      accessibilityLabel={`Abrir atendimento ${item.protocolo}`}
      style={({ hovered }) => [styles.row, hovered && styles.rowHover]}
    >
      <View style={[styles.cell, styles.cellProtocolo]}>
        <Text style={styles.cellText} numberOfLines={1}>{item.protocolo}</Text>
      </View>
      <View style={[styles.cell, styles.cellTipo]}>
        <Text style={styles.cellText} numberOfLines={1}>{item.tipo}</Text>
      </View>
      <View style={[styles.cell, styles.cellPrioridade]}>
        <PriorityBadge prioridade={item.prioridade} />
      </View>
      <View style={[styles.cell, styles.cellCliente]}>
        <Text style={styles.cellText} numberOfLines={1}>{item.cliente}</Text>
      </View>
      <View style={[styles.cell, styles.cellData]}>
        <Text style={styles.cellText}>{formatarData(item.criadoEm)}</Text>
      </View>
      <View style={[styles.cell, styles.cellAcoes, styles.cellLast]}>
        <Pressable
          onPress={(e) => {
            if (e && e.stopPropagation) e.stopPropagation();
            onActions(item, e.nativeEvent);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Ações do atendimento ${item.protocolo}`}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.text} />
        </Pressable>
      </View>
    </Pressable>
  );
}

function FilterChip({ label, selected, onPress }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipSelected]} accessibilityRole="button">
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export default function CentralDeAtendimentos({
  activeMenu = 'atendimentos',
  onNavigate,
  onAddAtendimento,
  onOpenAtendimento,
}) {
  const { colors } = usePreferences();
  const styles = useThemedStyles(createStyles);
  const { atendimentos, carregando, erro } = useAtendimentos();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [actionMenu, setActionMenu] = useState(null);

  const activeFiltersCount = filters.tipos.length + filters.prioridades.length;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return atendimentos.filter((item) => {
      if (
        term &&
        ![
          item.protocolo,
          item.tipo,
          PRIORIDADE_LABEL[item.prioridade] || item.prioridade,
          item.cliente,
          formatarData(item.criadoEm),
        ].some((value) => String(value || '').toLowerCase().includes(term))
      ) {
        return false;
      }
      if (filters.tipos.length && !filters.tipos.includes(item.tipo)) return false;
      if (filters.prioridades.length && !filters.prioridades.includes(item.prioridade)) return false;
      return true;
    });
  }, [atendimentos, search, filters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const pageItems = getPageItems(currentPage, totalPages);

  function handleNavigate(key, params) {
    if (onNavigate) onNavigate(key, params);
  }

  function handleSearch(text) {
    setSearch(text);
    setPage(1);
  }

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
    setPage(1);
    setFilterOpen(false);
  }

  function clearFilters() {
    setDraft(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setPage(1);
    setFilterOpen(false);
  }

  function openActions(item, nativeEvent) {
    const { width } = Dimensions.get('window');
    const menuWidth = 200;
    const pageX = nativeEvent?.pageX ?? width / 2;
    const pageY = nativeEvent?.pageY ?? 200;
    const left = Math.max(8, Math.min(pageX - menuWidth, width - menuWidth - 8));
    setActionMenu({ item, top: pageY + 12, left });
  }

  function closeActions() {
    setActionMenu(null);
  }

  function openItem(item) {
    if (!item) return;
    if (onOpenAtendimento) {
      onOpenAtendimento(item);
      return;
    }
    handleNavigate('atendimento', item);
  }

  function handleOpen() {
    const item = actionMenu?.item;
    closeActions();
    openItem(item);
  }

  const textoVazio = carregando
    ? 'Carregando atendimentos...'
    : erro || 'Nenhum atendimento encontrado.';

  return (
    <View style={styles.container}>
      <MenuGlobal activeMenu={activeMenu} onNavigate={handleNavigate} />

      <ScrollView style={styles.main} contentContainerStyle={styles.mainContent} showsVerticalScrollIndicator={false}>
        <View style={styles.titleRow}>
          <Ionicons name="people-outline" size={32} color={colors.text} style={styles.titleIcon} />
          <Text style={styles.title}>Central de Atendimentos</Text>
        </View>
        <Text style={styles.subtitle}>Gerencie e acompanhe atendimentos</Text>

        <View style={styles.toolbar}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={colors.text} />
            <TextInput
              style={styles.searchInput}
              placeholder="Pesquisar atendimento..."
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={handleSearch}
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

          <Pressable
            onPress={onAddAtendimento}
            accessibilityRole="button"
            accessibilityLabel="Adicionar atendimento"
            style={({ hovered }) => [styles.addButton, hovered && styles.addButtonHover]}
          >
            <Ionicons name="add" size={24} color={colors.onPrimary} />
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.tableHeader}>
            <View style={styles.cellProtocolo}><Text style={styles.headerText}>Protocolo</Text></View>
            <View style={styles.cellTipo}><Text style={styles.headerText}>Tipo</Text></View>
            <View style={styles.cellPrioridade}><Text style={styles.headerText}>Prioridade</Text></View>
            <View style={styles.cellCliente}><Text style={styles.headerText}>Cliente</Text></View>
            <View style={styles.cellData}><Text style={styles.headerText}>Data</Text></View>
            <View style={styles.cellAcoes}><Text style={styles.headerText}>Ações</Text></View>
          </View>

          {visible.length === 0 ? (
            <Text style={styles.emptyText}>{textoVazio}</Text>
          ) : (
            visible.map((item) => (
              <AtendimentoRow key={item.id} item={item} onActions={openActions} onOpen={openItem} />
            ))
          )}

          <View style={styles.footer}>
            <Text style={styles.footerText}>Mostrando {visible.length} de {filtered.length} atendimentos</Text>

            <View style={styles.pagination}>
              <Pressable
                onPress={() => setPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                style={[styles.pageButton, currentPage === 1 && styles.pageButtonDisabled]}
                accessibilityLabel="Página anterior"
              >
                <Ionicons name="caret-back" size={11} color={colors.text} />
              </Pressable>

              {pageItems.map((n) =>
                typeof n === 'string' ? (
                  <View key={n} style={styles.pageEllipsis}>
                    <Text style={styles.pageText}>…</Text>
                  </View>
                ) : (
                  <Pressable
                    key={n}
                    onPress={() => setPage(n)}
                    style={[styles.pageButton, n === currentPage && styles.pageButtonActive]}
                    accessibilityLabel={`Ir para a página ${n}`}
                  >
                    <Text style={[styles.pageText, n === currentPage && styles.pageTextActive]}>{n}</Text>
                  </Pressable>
                )
              )}

              <Pressable
                onPress={() => setPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                style={[styles.pageButton, currentPage === totalPages && styles.pageButtonDisabled]}
                accessibilityLabel="Próxima página"
              >
                <Ionicons name="caret-forward" size={11} color={colors.text} />
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal visible={filterOpen} transparent animationType="fade" onRequestClose={() => setFilterOpen(false)}>
        <Pressable style={styles.filterOverlay} onPress={() => setFilterOpen(false)}>
          <Pressable style={styles.filterPanel} onPress={() => {}}>
            <View style={styles.filterHeader}>
              <Text style={styles.filterTitle}>Filtrar atendimentos</Text>
              <Pressable onPress={() => setFilterOpen(false)} accessibilityLabel="Fechar">
                <Ionicons name="close" size={20} color={colors.text} />
              </Pressable>
            </View>

            <Text style={styles.filterLabel}>Prioridade</Text>
            <View style={styles.chipsRow}>
              {PRIORIDADES.map((p) => (
                <FilterChip
                  key={p}
                  label={PRIORIDADE_LABEL[p]}
                  selected={draft.prioridades.includes(p)}
                  onPress={() => toggleDraft('prioridades', p)}
                />
              ))}
            </View>

            <Text style={styles.filterLabel}>Tipo de atendimento</Text>
            <View style={styles.chipsRow}>
              {TIPOS.map((tp) => (
                <FilterChip key={tp} label={tp} selected={draft.tipos.includes(tp)} onPress={() => toggleDraft('tipos', tp)} />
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

      <Modal visible={!!actionMenu} transparent animationType="fade" onRequestClose={closeActions}>
        <Pressable style={styles.menuOverlay} onPress={closeActions}>
          {actionMenu && (
            <View style={[styles.actionMenu, { top: actionMenu.top, left: actionMenu.left }]}>
              <Pressable onPress={handleOpen} style={({ hovered }) => [styles.actionItem, hovered && styles.rowHover]}>
                <Ionicons name="open-outline" size={16} color={colors.text} />
                <Text style={styles.actionText}>Abrir atendimento</Text>
              </Pressable>
            </View>
          )}
        </Pressable>
      </Modal>
    </View>
  );
}