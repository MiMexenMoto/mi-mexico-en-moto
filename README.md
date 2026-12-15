# Mi México en moto

Bitácora de motoviajero para la República Mexicana:

- **Rutas:** sube tus GPX. El tipo de camino (cuota, libre o terracería) se detecta solo.
- **Lugares:** se marcan solos los estados, ciudades y Pueblos Mágicos por donde pasaste.
- **Planear ruta:** traza rutas punto a punto con casetas de moto, gasolina y tiempo de manejo.
- **Por visitar:** tu lista de lugares pendientes.

App web instalable (iPhone, Android, Mac y PC) con registro por correo y aprobación del administrador.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | La app completa |
| `sw.js`, `manifest.webmanifest`, `icons/` | Instalación como app y uso sin señal |
| `vias.txt` | Red principal de carreteras (© colaboradores de OpenStreetMap, ODbL) |
| `places.txt` | Ciudades y pueblos |
| `pm-info.json` | Qué ver en los 177 Pueblos Mágicos |
| `mexico.json` | Contornos de los estados |
| `casetas.json` | Tarifas de moto de CAPUFE y de algunas autopistas concesionadas |
| `gasolina.json` | Precio de referencia de la gasolina (el administrador lo actualiza desde la app) |
| `firestore.rules` | Reglas de seguridad para pegar en Firebase (no las usa la página) |

## Publicar una versión nueva

1. Sube los archivos cambiados al repositorio.
2. Cambia `VERSION` en `sw.js` (por ejemplo `mmm-v2`) para que todos los teléfonos descarguen la versión nueva.
