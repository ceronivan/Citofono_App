import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter'
import dayjs from 'dayjs'
import 'dayjs/locale/es'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import React, { useEffect } from 'react'
import { ActivityIndicator, Platform, StyleSheet, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ConfirmSheet } from '../components/ConfirmSheet'
import { useAuth } from '../stores/auth'
import { colors } from '../theme'

dayjs.locale('es')

/**
 * En web la app vive centrada con ancho de teléfono (igual que la versión Vue);
 * en iOS/Android ocupa la pantalla completa.
 */
/**
 * Web: anillo de foco visible solo al navegar con teclado (no el borde negro tras un clic)
 * y documento en español para lectores de pantalla y controles nativos.
 */
const WEB_CSS = `
  :focus { outline: none; }
  :focus-visible { outline: 3px solid ${colors.primary}; outline-offset: 2px; }
  input:focus-visible, textarea:focus-visible { outline-offset: 0; }
  @media (prefers-reduced-motion: reduce) { * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }
`

function useWebGlobals() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return
    document.documentElement.lang = 'es'
    if (document.getElementById('pr-web-globals')) return
    const style = document.createElement('style')
    style.id = 'pr-web-globals'
    style.textContent = WEB_CSS
    document.head.appendChild(style)
  }, [])
}

function PhoneStage({ children }: { children: React.ReactNode }) {
  useWebGlobals()
  if (Platform.OS !== 'web') return <>{children}</>
  return (
    <View style={stage.outer}>
      <View style={stage.phone}>{children}</View>
    </View>
  )
}

const stage = StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: '#101016',
    alignItems: 'center',
  },
  phone: {
    flex: 1,
    width: '100%',
    maxWidth: 460,
    backgroundColor: colors.bg,
    overflow: 'hidden',
  },
})

export default function RootLayout() {
  const initialized = useAuth((s) => s.initialized)
  const init = useAuth((s) => s.init)
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  })

  useEffect(() => {
    init()
  }, [init])

  if (!initialized || !fontsLoaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    )
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <PhoneStage>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: Platform.OS === 'web' ? 'fade' : 'slide_from_right',
            contentStyle: { backgroundColor: colors.bg },
          }}
        />
        <ConfirmSheet />
      </PhoneStage>
    </SafeAreaProvider>
  )
}
