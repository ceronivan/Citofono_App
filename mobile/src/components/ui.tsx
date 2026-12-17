/**
 * Kit de componentes base — port del design system de la versión Vue.
 */
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import React, { useEffect, useRef } from 'react'
import {
  ActivityIndicator,
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type PressableProps,
  type TextInputProps,
  type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, radius, shadow, weight } from '../theme'

type IconName = keyof typeof MaterialCommunityIcons.glyphMap

export const Icon = ({ name, size = 20, color = colors.text }: { name: string; size?: number; color?: string }) => (
  <MaterialCommunityIcons name={name as IconName} size={size} color={color} />
)

const NATIVE_DRIVER = Platform.OS !== 'web'

/** Ancho máximo del contenido en web (la app vive en una columna de teléfono, ver app/_layout.tsx). */
export const WEB_PHONE_MAX = 460

/**
 * Espacio inferior que debe dejar todo contenido con scroll para que el tab bar
 * flotante no tape lo último de la lista: bottom max(16, inset) + 64 de barra + respiro.
 */
export function useBottomSpace() {
  const insets = useSafeAreaInsets()
  return Math.max(insets.bottom, 16) + 64 + 24
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

// ─── Micro-interacciones ──────────────────────────────────────────────────────
/** Pressable con rebote suave (spring) al presionar. Conserva flex/width del style. */
export function ScalePressable({
  children,
  style,
  scaleTo = 0.96,
  ...props
}: PressableProps & { children: React.ReactNode; style?: ViewStyle | ViewStyle[]; scaleTo?: number }) {
  const scale = useRef(new Animated.Value(1)).current
  const pressIn = () =>
    Animated.spring(scale, { toValue: scaleTo, speed: 40, bounciness: 0, useNativeDriver: NATIVE_DRIVER }).start()
  const pressOut = () =>
    Animated.spring(scale, { toValue: 1, speed: 18, bounciness: 7, useNativeDriver: NATIVE_DRIVER }).start()
  return (
    <AnimatedPressable
      onPressIn={pressIn}
      onPressOut={pressOut}
      style={[style as never, { transform: [{ scale }] }]}
      {...props}
    >
      {children}
    </AnimatedPressable>
  )
}

/** Aparece con fade + subida sutil; `delay` permite stagger en listas. */
export function FadeUp({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: ViewStyle }) {
  const opacity = useRef(new Animated.Value(0)).current
  const translateY = useRef(new Animated.Value(10)).current
  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 260, delay, useNativeDriver: NATIVE_DRIVER }),
      Animated.timing(translateY, { toValue: 0, duration: 260, delay, useNativeDriver: NATIVE_DRIVER }),
    ]).start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>{children}</Animated.View>
}

/** Entrada con rebote (para anillos de éxito, badges). */
export function PopIn({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const scale = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.spring(scale, { toValue: 1, delay, speed: 14, bounciness: 12, useNativeDriver: NATIVE_DRIVER }).start()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>
}

// ─── Pantalla con header ──────────────────────────────────────────────────────
export function Screen({
  title,
  children,
  showBack = true,
  right,
  scroll = true,
  padded = true,
}: {
  title?: string
  children: React.ReactNode
  showBack?: boolean
  right?: React.ReactNode
  scroll?: boolean
  padded?: boolean
}) {
  const insets = useSafeAreaInsets()
  const bottomSpace = useBottomSpace()
  const body = padded ? <View style={s.body}>{children}</View> : <>{children}</>
  return (
    <View style={[s.screen, { paddingTop: insets.top }]}>
      {title !== undefined && (
        <View style={s.header}>
          {showBack ? <BackBtn /> : <View style={{ width: 44 }} />}
          <Text style={s.headerTitle} numberOfLines={1} accessibilityRole="header">{title}</Text>
          <View style={s.headerRight}>{right ?? <View style={{ width: 44 }} />}</View>
        </View>
      )}
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ paddingBottom: bottomSpace }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {body}
        </ScrollView>
      ) : (
        body
      )}
    </View>
  )
}

export function BackBtn() {
  const router = useRouter()
  return (
    <Pressable
      style={({ pressed }) => [s.backBtn, pressed && s.pressed]}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      accessibilityRole="button"
      accessibilityLabel="Atrás"
      hitSlop={4}
    >
      <Icon name="arrow-left" size={20} />
    </Pressable>
  )
}

// ─── Botones ──────────────────────────────────────────────────────────────────
export function Btn({
  children,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  style,
}: {
  children: React.ReactNode
  onPress?: () => void
  /**
   * primary: acción principal · secondary: alternativa (lila suave) ·
   * outline: cancelar/volver (blanco con borde visible) · danger/success: con texto blanco AA
   */
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'success'
  icon?: string
  loading?: boolean
  disabled?: boolean
  style?: ViewStyle
}) {
  const bg =
    variant === 'primary' ? colors.primary
    : variant === 'danger' ? colors.errorStrong
    : variant === 'success' ? colors.successStrong
    : variant === 'outline' ? colors.surface
    : colors.primarySoft
  const fg = variant === 'secondary' ? colors.primary : variant === 'outline' ? colors.text : '#fff'
  return (
    <ScalePressable
      style={[
        s.btn,
        { backgroundColor: bg, opacity: disabled || loading ? 0.5 : 1 },
        variant === 'outline' && s.btnOutline,
        style as ViewStyle,
      ]}
      scaleTo={0.97}
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Icon name={icon} size={18} color={fg} />}
          <Text style={[s.btnText, { color: fg }]}>{children}</Text>
        </>
      )}
    </ScalePressable>
  )
}

/**
 * Acción secundaria compacta dentro de una tarjeta (Cancelar, Eliminar, Archivar…).
 * Píldora con borde visible y área táctil ≥ 44 px (con hitSlop): reemplaza los textos
 * grises/rojos sueltos que en móvil no se leían como botón.
 */
export function PillAction({
  label,
  icon,
  onPress,
  tone = 'neutral',
  accessibilityLabel,
}: {
  label: string
  icon?: string
  onPress: () => void
  tone?: 'neutral' | 'danger' | 'success'
  accessibilityLabel?: string
}) {
  const fg = tone === 'danger' ? colors.errorStrong : tone === 'success' ? colors.successStrong : colors.text
  const border = tone === 'danger' ? colors.errorStrong : tone === 'success' ? colors.successStrong : colors.borderStrong
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.pill, { borderColor: border }, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      hitSlop={6}
    >
      {icon ? <Icon name={icon} size={16} color={fg} /> : null}
      <Text style={[s.pillText, { color: fg }]}>{label}</Text>
    </Pressable>
  )
}

// ─── Inputs ───────────────────────────────────────────────────────────────────
export function Input({
  label,
  style,
  error,
  ...props
}: TextInputProps & { label?: string; error?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {label && <Text style={s.inputLabel}>{label}</Text>}
      <TextInput
        placeholderTextColor={colors.textTertiary}
        style={[s.input, error ? s.inputInvalid : null, style]}
        {...props}
      />
      {error ? <Text style={s.fieldError}>{error}</Text> : null}
    </View>
  )
}

export function SelectSheet<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Seleccionar…',
  error,
}: {
  label?: string
  value: T | ''
  options: { value: T; title: string; icon?: string }[]
  onChange: (v: T) => void
  placeholder?: string
  error?: string
}) {
  const [open, setOpen] = React.useState(false)
  const current = options.find((o) => o.value === value)
  return (
    <View style={{ gap: 6 }}>
      {label && <Text style={s.inputLabel}>{label}</Text>}
      <Pressable
        style={[s.input, s.selectField, error ? s.inputInvalid : null]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label ?? 'Seleccionar'}: ${current?.title ?? 'sin seleccionar'}`}
      >
        <Text style={{ flex: 1, color: current ? colors.text : colors.textTertiary, fontSize: 16, ...weight.regular }} numberOfLines={1}>
          {current?.title ?? placeholder}
        </Text>
        <Icon name="chevron-down" size={18} color={colors.textTertiary} />
      </Pressable>
      {error ? <Text style={s.fieldError}>{error}</Text> : null}
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={label ?? 'Seleccionar'}>
        {options.map((o) => (
          <Pressable
            key={o.value}
            style={({ pressed }) => [s.sheetOption, o.value === value && s.sheetOptionActive, pressed && s.pressed]}
            onPress={() => { onChange(o.value); setOpen(false) }}
            accessibilityRole="button"
            accessibilityState={{ selected: o.value === value }}
          >
            {o.icon && <Icon name={o.icon} size={18} color={o.value === value ? colors.primary : colors.textSecondary} />}
            <Text style={[s.sheetOptionText, o.value === value && { color: colors.primary, ...weight.bold }]}>
              {o.title}
            </Text>
            {o.value === value && <Icon name="check" size={18} color={colors.primary} />}
          </Pressable>
        ))}
      </BottomSheet>
    </View>
  )
}

// ─── Bottom sheet genérico ────────────────────────────────────────────────────
/**
 * Hoja inferior para formularios y selecciones.
 * - En web queda centrada con el ancho de la columna de teléfono (no ocupa todo el monitor).
 * - Alto máximo 90 % de la ventana con scroll interno: nunca corta el botón de guardar.
 * - Botón de cerrar visible (Nielsen #3, control y libertad) además de tocar el fondo.
 * - En iOS el teclado empuja la hoja hacia arriba en vez de taparla.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
}) {
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        style={s.sheetRoot}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={s.sheetBackdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
        />
        <View
          style={[s.sheet, { maxHeight: height * 0.9 - insets.top, paddingBottom: Math.max(20, insets.bottom) }]}
          accessibilityViewIsModal
        >
          <View style={s.sheetHandle} />
          <View style={s.sheetHeader}>
            <Text style={s.sheetTitle} accessibilityRole="header" numberOfLines={2}>{title ?? ''}</Text>
            <Pressable
              style={({ pressed }) => [s.sheetClose, pressed && s.pressed]}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              hitSlop={6}
            >
              <Icon name="close" size={20} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ paddingBottom: 4 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

// ─── Tarjetas y filas ─────────────────────────────────────────────────────────
export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>
}

export function ListRow({
  icon,
  iconColor = colors.primary,
  iconBg = colors.primarySoft,
  title,
  subtitle,
  meta,
  right,
  onPress,
  footer,
  index = 0,
}: {
  icon: string
  iconColor?: string
  iconBg?: string
  title: string
  subtitle?: string
  meta?: string
  right?: React.ReactNode
  onPress?: () => void
  /** Contenido extra dentro de la misma tarjeta, debajo de la fila (p. ej. la respuesta de la administración). */
  footer?: React.ReactNode
  /** Posición en la lista — escalona la animación de entrada. */
  index?: number
}) {
  const content = (
    <>
      <View style={s.rowMain}>
      <View style={[s.rowIcon, { backgroundColor: iconBg }]}>
        <Icon name={icon} size={22} color={iconColor} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.rowTitle} numberOfLines={2}>{title}</Text>
        {subtitle ? <Text style={s.rowSubtitle} numberOfLines={2}>{subtitle}</Text> : null}
        {meta ? <Text style={s.rowMeta}>{meta}</Text> : null}
      </View>
      {right}
      </View>
      {footer}
    </>
  )
  return (
    <FadeUp delay={Math.min(index, 8) * 45}>
      {onPress ? (
        <ScalePressable style={s.row} scaleTo={0.98} onPress={onPress} accessibilityRole="button">
          {content}
        </ScalePressable>
      ) : (
        <View style={s.row}>{content}</View>
      )}
    </FadeUp>
  )
}

// ─── Chips de estado ──────────────────────────────────────────────────────────
const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: 'Pendiente', color: '#B45309', bg: colors.warningSoft },
  approved: { label: 'Aprobada', color: '#15803D', bg: colors.successSoft },
  rejected: { label: 'Rechazada', color: '#B91C1C', bg: colors.errorSoft },
  cancelled: { label: 'Cancelada', color: colors.textSecondary, bg: colors.surface2 },
  in_review: { label: 'En revisión', color: '#1D4ED8', bg: colors.infoSoft },
  resolved: { label: 'Resuelto', color: '#15803D', bg: colors.successSoft },
  expected: { label: 'En camino', color: '#B45309', bg: colors.warningSoft },
  delivered: { label: 'Entregado', color: '#15803D', bg: colors.successSoft },
  confirmed: { label: 'Confirmado', color: '#15803D', bg: colors.successSoft },
  scheduled: { label: 'Programado', color: '#1D4ED8', bg: colors.infoSoft },
  in_progress: { label: 'En curso', color: '#B45309', bg: colors.warningSoft },
  completed: { label: 'Completado', color: '#15803D', bg: colors.successSoft },
  current: { label: 'Al día', color: '#15803D', bg: colors.successSoft },
  delinquent: { label: 'En mora', color: '#B91C1C', bg: colors.errorSoft },
}

export function StatusChip({ status, label }: { status: string; label?: string }) {
  const meta = STATUS_META[status] ?? { label: status, color: colors.textSecondary, bg: colors.surface2 }
  return (
    <View style={[s.chip, { backgroundColor: meta.bg }]}>
      <Text style={[s.chipText, { color: meta.color }]}>{label ?? meta.label}</Text>
    </View>
  )
}

// ─── Estados vacíos / carga ───────────────────────────────────────────────────
export function EmptyState({ icon, message }: { icon: string; message: string }) {
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}>
        <Icon name={icon} size={30} color={colors.textTertiary} />
      </View>
      <Text style={s.emptyText}>{message}</Text>
    </View>
  )
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <Text style={s.sectionTitle}>{children}</Text>
}

export function Avatar({ url, size = 44, icon = 'account-outline' }: { url?: string; size?: number; icon?: string }) {
  return url ? (
    <Image source={{ uri: url }} style={{ width: size, height: size, borderRadius: size / 2 }} />
  ) : (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={size * 0.5} color={colors.textDisabled} />
    </View>
  )
}

// ─── Estilos ──────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: 20, paddingTop: 8 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 52,
    gap: 8,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    ...weight.bold,
    color: colors.text,
    letterSpacing: -0.2,
  },
  headerRight: { minWidth: 44, alignItems: 'flex-end' },

  backBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: colors.surface2,
    alignItems: 'center', justifyContent: 'center',
  },
  pressed: { transform: [{ scale: 0.95 }] },

  btn: {
    minHeight: 52,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
  },
  pill: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    minHeight: 36, paddingHorizontal: 12, borderRadius: radius.full,
    borderWidth: 1.5, backgroundColor: colors.surface,
  },
  pillText: { fontSize: 13, ...weight.bold },
  btnOutline: { borderWidth: 1.5, borderColor: colors.borderStrong },
  btnText: { fontSize: 16, ...weight.bold, letterSpacing: -0.1, textAlign: 'center', flexShrink: 1 },

  inputLabel: { fontSize: 14, ...weight.semibold, color: colors.text },
  input: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.text,
    ...weight.regular,
  },
  selectField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputInvalid: { borderColor: colors.errorStrong },
  fieldError: { fontSize: 13, ...weight.medium, color: colors.errorStrong },

  sheetRoot: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheetBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(9,9,11,0.5)' },
  sheet: {
    width: '100%',
    maxWidth: Platform.OS === 'web' ? WEB_PHONE_MAX : undefined,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 8,
    ...shadow.lg,
  },
  sheetHandle: {
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: colors.borderStrong, alignSelf: 'center', marginBottom: 8,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  sheetTitle: { flex: 1, fontSize: 18, ...weight.extrabold, letterSpacing: -0.4, color: colors.text },
  sheetClose: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center',
  },
  sheetOption: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 14, paddingHorizontal: 8,
    borderRadius: 12,
  },
  sheetOptionActive: { backgroundColor: colors.primary10 },
  sheetOptionText: { flex: 1, fontSize: 16, color: colors.text, ...weight.regular },

  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 16,
    ...shadow.xs,
  },

  row: {
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 13,
    ...shadow.xs,
  },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowIcon: {
    width: 44, height: 44, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center',
  },
  rowTitle: { fontSize: 15, ...weight.bold, color: colors.text },
  rowSubtitle: { fontSize: 13.5, color: colors.textSecondary, marginTop: 2, lineHeight: 18, ...weight.regular },
  rowMeta: { fontSize: 12.5, color: colors.textSecondary, marginTop: 3, ...weight.regular },

  chip: {
    borderRadius: radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  chipText: { fontSize: 12, ...weight.bold },

  empty: { alignItems: 'center', paddingVertical: 48, gap: 12 },
  emptyIcon: {
    width: 64, height: 64, borderRadius: 20,
    backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center',
  },
  emptyText: { fontSize: 14.5, color: colors.textSecondary, textAlign: 'center', maxWidth: 240, ...weight.regular },

  sectionTitle: {
    fontSize: 13, ...weight.bold, color: colors.textTertiary,
    textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 10, marginTop: 18,
  },
})
