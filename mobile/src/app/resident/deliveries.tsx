import { yupResolver } from '@hookform/resolvers/yup'
import dayjs from 'dayjs'
import React, { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { BottomSheet, Btn, EmptyState, Icon, PillAction, Screen } from '../../components/ui'
import * as db from '../../data/db'
import { FormInput } from '../../forms/fields'
import { deliverySchema, type DeliveryForm } from '../../forms/schemas'
import { useCollection } from '../../hooks/useCollection'
import { useAuth, useComplexId, useMembership } from '../../stores/auth'
import { confirmAsk } from '../../stores/confirm'
import { colors, shadow, weight } from '../../theme'
import type { Delivery } from '../../types'

const VENDORS = [
  { name: 'Pizza', icon: 'pizza' },
  { name: 'Hamburguesa', icon: 'hamburger' },
  { name: 'Mercado', icon: 'cart-outline' },
  { name: 'Farmacia', icon: 'pill' },
  { name: 'Paquete', icon: 'package-variant-closed' },
  { name: 'Otro', icon: 'moped-outline' },
]

const STATUS_META: Record<string, { label: string; color: string; icon: string }> = {
  expected: { label: 'En camino', color: '#D97706', icon: 'moped-outline' },
  delivered: { label: 'Entregado', color: '#16A34A', icon: 'check-circle-outline' },
  cancelled: { label: 'Cancelado', color: '#9CA3AF', icon: 'close-circle-outline' },
}

export default function Deliveries() {
  const user = useAuth((s) => s.user)
  const membership = useMembership()
  const complexId = useComplexId()
  const items = useCollection<Delivery>(
    'deliveries',
    (d) => d.residentId === user?.id,
    (a, b) => b.createdAt - a.createdAt,
  )

  const [open, setOpen] = useState(false)

  const { control, handleSubmit, watch, setValue, reset, formState } = useForm<DeliveryForm>({
    resolver: yupResolver(deliverySchema),
    mode: 'onChange',
    defaultValues: { vendor: '', description: '', code: '' },
  })
  const vendor = watch('vendor')

  const save = handleSubmit((v) => {
    if (!complexId || !user) return
    db.add(db.col(complexId, 'deliveries'), {
      residentId: user.id,
      apartmentNumber: membership?.apartmentNumber ?? '',
      ...(membership?.tower ? { tower: membership.tower } : {}),
      ...(membership?.unitId ? { unitId: membership.unitId } : {}),
      vendor: v.vendor.trim(),
      description: v.description.trim(),
      code: v.code.trim(),
      status: 'expected',
    })
    setOpen(false)
    reset()
  })

  async function cancel(d: Delivery) {
    const ok = await confirmAsk({
      title: '¿Cancelar domicilio?',
      message: `Portería ya no autorizará el código ${d.code} de ${d.vendor}.`,
      confirmText: 'Sí, cancelar',
      cancelText: 'Volver',
    })
    if (ok && complexId) db.update(db.col(complexId, 'deliveries'), d.id, { status: 'cancelled' })
  }

  return (
    <Screen title="Mis Domicilios">
      <Text style={s.intro}>
        Registra el código de tu domicilio para que portería autorice la entrega sin llamarte.
      </Text>
      <Btn icon="plus" onPress={() => setOpen(true)} style={{ marginBottom: 16 }}>
        Registrar domicilio
      </Btn>

      {items.length === 0 ? (
        <EmptyState icon="moped-outline" message="No tienes domicilios registrados" />
      ) : (
        <View style={{ gap: 10 }}>
          {items.map((d) => {
            const meta = STATUS_META[d.status]
            return (
              <View key={d.id} style={s.card}>
                <View style={[s.cardIcon, { backgroundColor: meta.color + '18' }]}>
                  <Icon name={meta.icon} size={22} color={meta.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.vendor}>{d.vendor}</Text>
                  {d.description ? <Text style={s.desc} numberOfLines={1}>{d.description}</Text> : null}
                  <Text style={s.date}>{dayjs(d.createdAt).format('DD MMM, h:mm a')}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 3 }}>
                  {d.status === 'expected' && <Text style={s.code}>{d.code}</Text>}
                  <Text style={[s.status, { color: meta.color }]}>{meta.label}</Text>
                  {d.status === 'expected' && (
                    <View style={{ marginTop: 4 }}>
                      <PillAction
                        label="Cancelar"
                        tone="danger"
                        onPress={() => cancel(d)}
                        accessibilityLabel={`Cancelar domicilio de ${d.vendor}`}
                      />
                    </View>
                  )}
                </View>
              </View>
            )
          })}
        </View>
      )}

      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Registrar domicilio">
        <Text style={s.sheetLabel}>¿Qué esperas?</Text>
        <View style={s.vendorGrid}>
          {VENDORS.map((v) => (
            <Pressable
              key={v.name}
              style={[s.vendorChip, vendor === v.name && s.vendorChipOn]}
              onPress={() => setValue('vendor', v.name, { shouldValidate: true })}
            >
              <Icon name={v.icon} size={18} color={vendor === v.name ? colors.primary : colors.textSecondary} />
              <Text style={[s.vendorChipText, vendor === v.name && { color: colors.primary }]}>{v.name}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ gap: 12, marginTop: 14 }}>
          <FormInput control={control} name="vendor" label="Negocio / App" placeholder="Domino's, Rappi…" />
          <FormInput control={control} name="description" label="Detalle (opcional)" placeholder="Pizza grande pepperoni" />
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}>
              <FormInput control={control} name="code" label="Código de entrega" placeholder="4821" keyboardType="number-pad" maxLength={6} />
            </View>
            <Btn
              variant="secondary"
              icon="dice-multiple-outline"
              onPress={() => setValue('code', String(Math.floor(1000 + Math.random() * 9000)), { shouldValidate: true })}
            >
              Generar
            </Btn>
          </View>
          <Text style={s.hint}>Usa el código que te dio la app de domicilios, o genera uno y dáselo al repartidor.</Text>
          <Btn disabled={!formState.isValid} onPress={save}>Registrar</Btn>
        </View>
      </BottomSheet>
    </Screen>
  )
}

const s = StyleSheet.create({
  intro: { ...weight.regular, fontSize: 14.5, color: colors.textSecondary, lineHeight: 19, marginBottom: 14 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: colors.surface, borderRadius: 16, padding: 13, ...shadow.xs,
  },
  cardIcon: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  vendor: { fontSize: 14, ...weight.bold, color: colors.text },
  desc: { ...weight.regular, fontSize: 13, color: colors.textSecondary },
  date: { ...weight.regular, fontSize: 12, color: colors.textTertiary, marginTop: 1 },
  code: {
    fontSize: 16, ...weight.extrabold, letterSpacing: 2, color: colors.primary,
    backgroundColor: colors.primarySoft, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 2, overflow: 'hidden',
  },
  status: { fontSize: 12, ...weight.semibold },

  sheetLabel: { ...weight.regular, fontSize: 13, color: colors.textSecondary, marginBottom: 8 },
  vendorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  vendorChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: colors.surface2, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 9,
    borderWidth: 1.5, borderColor: 'transparent',
  },
  vendorChipOn: { borderColor: colors.primary, backgroundColor: colors.primary10 },
  vendorChipText: { fontSize: 13, ...weight.semibold, color: colors.textSecondary },
  hint: { ...weight.regular, fontSize: 13, color: colors.textTertiary, lineHeight: 17 },
})
