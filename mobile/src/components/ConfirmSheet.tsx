import React from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useConfirm } from '../stores/confirm'
import { colors, weight } from '../theme'
import { Icon } from './ui'

/** Diálogo global de confirmación — montado una vez en el layout raíz. */
export function ConfirmSheet() {
  const { visible, options, answer } = useConfirm()
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => answer(false)}>
      <View style={s.backdrop}>
        <View style={s.card} accessibilityViewIsModal accessibilityRole="alert">
          <View style={[s.icon, { backgroundColor: options.danger ? colors.errorSoft : colors.primarySoft }]}>
            <Icon
              name={options.danger ? 'alert-circle-outline' : 'help-circle-outline'}
              size={26}
              color={options.danger ? colors.error : colors.primary}
            />
          </View>
          <Text style={s.title} accessibilityRole="header">{options.title}</Text>
          {options.message ? <Text style={s.message}>{options.message}</Text> : null}
          <View style={s.actions}>
            {/* cancelText vacío = aviso informativo de un solo botón */}
            {options.cancelText.trim() ? (
              <Pressable
                style={({ pressed }) => [s.btn, s.btnCancel, pressed && s.pressed]}
                onPress={() => answer(false)}
                accessibilityRole="button"
              >
                <Text style={s.btnCancelText}>{options.cancelText}</Text>
              </Pressable>
            ) : null}
            <Pressable
              style={({ pressed }) => [
                s.btn,
                { backgroundColor: options.danger ? colors.errorStrong : colors.primary },
                pressed && s.pressed,
              ]}
              onPress={() => answer(true)}
              accessibilityRole="button"
            >
              <Text style={s.btnConfirmText}>{options.confirmText}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const s = StyleSheet.create({
  backdrop: {
    flex: 1, backgroundColor: 'rgba(9,9,11,0.5)',
    alignItems: 'center', justifyContent: 'center', padding: 28,
  },
  card: {
    backgroundColor: colors.surface, borderRadius: 24,
    padding: 22, width: '100%', maxWidth: 340, alignItems: 'center',
  },
  icon: {
    width: 56, height: 56, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center', marginBottom: 12,
  },
  title: { fontSize: 17, ...weight.extrabold, letterSpacing: -0.3, color: colors.text, textAlign: 'center' },
  message: { ...weight.regular, fontSize: 14.5, color: colors.textSecondary, lineHeight: 20, textAlign: 'center', marginTop: 4 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18, alignSelf: 'stretch' },
  btn: {
    flex: 1, minHeight: 48, borderRadius: 9999, paddingHorizontal: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  // Cancelar: blanco con borde visible (el gris claro sobre la tarjeta blanca no se distinguía en móvil)
  btnCancel: { backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.borderStrong },
  btnCancelText: { fontSize: 15, ...weight.bold, color: colors.text, textAlign: 'center' },
  btnConfirmText: { fontSize: 15, ...weight.bold, color: '#fff', textAlign: 'center' },
  pressed: { transform: [{ scale: 0.97 }] },
})
