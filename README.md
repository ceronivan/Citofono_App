# PortalResidencial (Citofono App)

Portal para conjuntos residenciales con tres aplicativos según el rol: **residente** (propietario o habitante), **administración** y **portería**.

Una sola base de código en [`mobile/`](mobile/) hecha con **Expo (React Native)** que corre en **iOS, Android y web**.

## Cómo correrla

```bash
cd mobile
npm install
npm run web      # en el navegador
npm start        # código QR para Expo Go en el teléfono
```

La app arranca en **modo demo** (datos de ejemplo guardados en el dispositivo, sin Firebase). En el login hay un panel DEMO con un botón por rol. Cuentas y códigos de prueba en [`ENTREGABLE-SESION.md`](ENTREGABLE-SESION.md).

Para publicar la versión web: `cd mobile && npx expo export --platform web` (genera `mobile/dist/`).

## Estructura del repositorio

| Ruta | Qué es |
|---|---|
| `mobile/` | La app Expo (ver [`mobile/README.md`](mobile/README.md) para la arquitectura) |
| `tokens.json` | Fuente única de design tokens (colores, tipografía, espaciado) |
| `scripts/generate-tokens.mjs` | `npm run tokens` regenera `mobile/src/theme.ts` desde `tokens.json` |
| `firestore.rules`, `firebase.json`, `.firebaserc` | Configuración del proyecto Firebase `citofono-app` (aún no desplegada) |
| `ENTREGABLE-SESION.md` | Trabajo realizado y roadmap |

## Versión Vue (archivada)

La primera versión web en Vue 3 + Vuetify se archivó en diciembre de 2026 porque la app Expo ya cubre la web y tiene más funciones (roles propietario/habitante, multas, facturación). Su código completo sigue disponible en el tag [`vue-final`](https://github.com/ceronivan/Citofono_App/tree/vue-final) y en la rama `archive/vue`.
