import React, { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { BottomSheet, Btn, Input, Screen, StatusChip } from '../../components/ui'
import * as db from '../../data/db'
import { useCollection } from '../../hooks/useCollection'
import { useComplexId } from '../../stores/auth'
import { colors, shadow, weight } from '../../theme'
import type { Unit } from '../../types'

export default function Units() {
  const complexId = useComplexId()
  const units = useCollection<Unit>('units', undefined, (a, b) => a.label.localeCompare(b.label))
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'delinquent' | 'current'>('all')
  const [selected, setSelected] = useState<Unit | null>(null)

  const delinquentCount = units.filter((u) => u.feeStatus === 'delinquent').length
  const filtered = units.filter((u) => {
    if (filter !== 'all' && u.feeStatus !== filter) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return u.number.includes(q) || u.label.toLowerCase().includes(q) ||
      (u.ownerNames ?? []).some((n) => n.toLowerCase().includes(q))
  })

  const period = (() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })()

  function setStatus(status: 'current' | 'delinquent') {
    if (!complexId || !selected) return
    db.update(db.col(complexId, 'units'), selected.id, { feeStatus: status, feePeriod: period })
    setSelected(null)
  }

  return (
    <Screen title="Unidades y cartera">
      <View style={s.summary}>
        <View style={s.summaryCard}><Text style={s.summaryValue}>{units.length}</Text><Text style={s.summaryLabel}>Apartamentos</Text></View>
        <View style={s.summaryCard}><Text style={[s.summaryValue, { color: colors.errorStrong }]}>{delinquentCount}</Text><Text style={s.summaryLabel}>En mora</Text></View>
        <View style={s.summaryCard}><Text style={[s.summaryValue, { color: colors.successStrong }]}>{units.length - delinquentCount}</Text><Text style={s.summaryLabel}>Al día</Text></View>
      </View>

      <Input placeholder="Buscar apto o propietario…" value={search} onChangeText={setSearch} />

      <View style={s.filters}>
        {([['all', 'Todos'], ['delinquent', 'En mora'], ['current', 'Al día']] as const).map(([key, label]) => (
          <Pressable
            key={key}
            style={[s.filterChip, filter === key && s.filterChipOn]}
            onPress={() => setFilter(key)}
          >
            <Text style={[s.filterChipText, filter === key && { color: '#fff' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={s.grid}>
        {filtered.map((u) => (
          <View key={u.id} style={s.gridCell}>
            <Pressable
              style={({ pressed }) => [
                s.cell,
                u.feeStatus === 'delinquent' && s.cellDelinquent,
                !u.ownerIds.length && s.cellEmpty,
                pressed && { transform: [{ scale: 0.96 }] },
              ]}
              onPress={() => setSelected(u)}
              accessibilityRole="button"
              accessibilityLabel={`${u.label}, ${u.ownerNames?.[0] ?? 'sin registrar'}, ${u.feeStatus === 'delinquent' ? 'en mora' : 'al día'}`}
            >
              <Text style={s.cellNumber}>{u.label}</Text>
              <Text style={s.cellOwner} numberOfLines={1}>{u.ownerNames?.[0] ?? 'Sin registrar'}</Text>
              {u.feeStatus === 'delinquent' && <Text style={s.cellLate}>En mora</Text>}
              <View style={[s.dot, { backgroundColor: u.feeStatus === 'delinquent' ? colors.error : colors.success }]} />
            </Pressable>
          </View>
        ))}
      </View>

      <BottomSheet visible={!!selected} onClose={() => setSelected(null)} title={selected?.label ?? ''}>
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ ...weight.regular, fontSize: 14.5, color: colors.textSecondary }}>
              {selected?.ownerNames?.length ? selected.ownerNames.join(', ') : 'Sin propietario registrado'}
            </Text>
            {selected && <StatusChip status={selected.feeStatus} />}
          </View>
          <Text style={{ ...weight.regular, fontSize: 13, color: colors.textTertiary }}>
            Estado de la cuota de administración — periodo {period}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn variant="success" icon="check-circle-outline" style={{ flex: 1 }} onPress={() => setStatus('current')}>Al día</Btn>
            <Btn variant="danger" icon="alert-circle-outline" style={{ flex: 1 }} onPress={() => setStatus('delinquent')}>En mora</Btn>
          </View>
          <Text style={{ ...weight.regular, fontSize: 13, color: colors.textTertiary, lineHeight: 17 }}>
            Los aptos en mora no podrán reservar amenidades configuradas con bloqueo.
          </Text>
        </View>
      </BottomSheet>
    </Screen>
  )
}

const s = StyleSheet.create({
  summary: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  summaryCard: {
    flex: 1, alignItems: 'center', gap: 2,
    backgroundColor: colors.surface, borderRadius: 16, paddingVertical: 14, ...shadow.xs,
  },
  summaryValue: { fontSize: 22, ...weight.extrabold, letterSpacing: -0.5, color: colors.text },
  summaryLabel: { ...weight.regular, fontSize: 12, color: colors.textSecondary },

  filters: { flexDirection: 'row', gap: 8, marginVertical: 12 },
  filterChip: {
    paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 9999, backgroundColor: colors.surface, ...shadow.xs,
  },
  filterChipOn: { backgroundColor: colors.text },
  filterChipText: { fontSize: 13, ...weight.semibold, color: colors.textSecondary },

  /* Celdas de ancho fijo → todas las unidades del mismo tamaño */
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  gridCell: { width: '33.33%', padding: 4 },
  cell: {
    minHeight: 64,
    backgroundColor: colors.surface, borderRadius: 14, padding: 12,
    borderWidth: 1.5, borderColor: 'transparent', ...shadow.xs,
  },
  cellDelinquent: { borderColor: colors.errorSoft, backgroundColor: '#FFFBFB' },
  cellEmpty: { backgroundColor: colors.surface2 },
  // paddingRight: el punto de estado ya no se monta sobre "Torre A · 101"
  cellNumber: { fontSize: 14, ...weight.extrabold, color: colors.text, paddingRight: 12 },
  cellLate: { fontSize: 12, ...weight.bold, color: colors.errorStrong, marginTop: 2 },
  cellOwner: { ...weight.regular, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  dot: { position: 'absolute', top: 10, right: 10, width: 8, height: 8, borderRadius: 4 },
})
