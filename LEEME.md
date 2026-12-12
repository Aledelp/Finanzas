# Finanzas: seguimiento de un plan financiero familiar

App web instalable (PWA) para seguir el día a día de un plan de ahorro en pareja: gastos del mes, cierre con reparto del sobrante, patrimonio por bolsas, inversiones y objetivo de vivienda.

- Funciona sin conexión. **Todo se guarda solo en el dispositivo**: no hay servidor, ni cuentas, ni conexión con bancos.
- Se publica **vacía**. Incluye un ejemplo inventado, marcado como ejemplo, que se carga y se borra desde la propia app.
- Los datos de cada uno entran con «Importar copia» (.json) o a mano en Ajustes. **Este repositorio no contiene datos personales**; no subas nunca una copia exportada (el `.gitignore` las excluye).
- Pensada para iPhone: barra de pestañas inferior, zonas seguras, modo claro y oscuro, español y euros (1.234 €).
- Diseño: un archivador de papel. Cinco colores planos, uno por sección (Hoy amarillo, Gastos coral, Cierre magenta, Patrimonio violeta, Vivienda azul), tinta negra sobre papel blanco, bordes rectos y cifras en Fraunces. Las bolsas son carpetas con pestaña. Las dos tipografías (Fraunces y Archivo) van incluidas en la app, así que se ve igual sin conexión.

## Pantallas

| Pestaña | Qué hace |
|---|---|
| Hoy | Gastado este mes desde la cuenta común frente al presupuesto, lo que queda y el botón para apuntar un gasto. |
| Gastos | Movimientos por mes, presupuesto por categoría con avisos y gastos fijos que se apuntan solos. Las entradas de dinero se apuntan aparte, sin restar de los gastos, y cada mes admite una nota (por ejemplo, qué fechas cubren los datos). |
| Cierre | Calcula el sobrante, aplica la regla de reparto y lista las transferencias. Al marcarlas, se suman a cada bolsa. |
| Patrimonio | Bolsas y cuentas con objetivo y progreso, inversiones (aportado, valor, rentabilidad) y evolución mensual frente a la proyección. |
| Vivienda | Simulador por escenarios con los saldos reales: entrada + gastos, lo que se lleva y lo que falta. |
| Ajustes (engranaje) | Todas las cifras y reglas, exportar e importar copia (.json) y exportar movimientos (CSV). |

## La regla de reparto

Con lo que sobra tras cubrir el mes: primero se repone el fondo de emergencia hasta su objetivo; del resto, un porcentaje va a la reserva de vivienda y lo demás a bolsa, repartido entre los fondos elegidos. Todos los porcentajes, objetivos y cuentas de destino se configuran en Ajustes.

El sobrante se puede indicar a mano o calcular: es lo que excede de su «colchón» en las cuentas del día a día (antes se repone la cuenta común con lo que sobra en las personales).

## Dos móviles

Cada móvil guarda sus datos. Para juntarlos: en uno, **Ajustes → Exportar copia**; se envía el archivo (AirDrop, mensajería…) y en el otro **Importar copia → Fusionar**. Se combina dato a dato, sin duplicar, y gana el cambio más reciente.

## Estructura

```
src/            código fuente
  index.html    estructura
  styles.css    sistema visual: paleta, tipografía y componentes (claro y oscuro)
  app.js        pantallas, almacenamiento y copias
  rules.js      reglas del plan: reparto, cierre, proyección, fusión (funciones puras)
  demo.js       ejemplo inventado
test/           pruebas de rules.js (cifras inventadas)
www/            versión compilada (se genera con npm run build; no se guarda en main)
resources/      icono 1024×1024
```

## Desarrollo

```
npm install
npm test          # pruebas de las reglas
npm run build     # genera www/ con el service worker
npx serve www     # o cualquier servidor estático
```

## Publicar en GitHub Pages

El código vive en `main` y la versión compilada en `gh-pages`:

```
npm run build
git worktree add /tmp/pages gh-pages   # la primera vez: git worktree add --orphan -b gh-pages /tmp/pages
cp -R www/. /tmp/pages/ && cd /tmp/pages && git add -A && git commit -m "Publica" && git push origin gh-pages
```

En GitHub: **Settings → Pages → Deploy from a branch → gh-pages / (root)**.

## Instalar en el iPhone

Abre la dirección en Safari → botón **Compartir** → **Añadir a pantalla de inicio**. Los datos de la app instalada son independientes de los de la pestaña de Safari: importa tu copia desde la app ya instalada.

## Empaquetar con Capacitor (App Store)

El proyecto ya trae `capacitor.config.json` y las dependencias de Capacitor 7 (almacenamiento con Preferences, exportación con Filesystem y Share). Con un Mac y Xcode 16:

```
npm install
npm run build
npx cap add ios      # solo la primera vez: crea la carpeta ios/
npx cap sync ios
npx cap open ios
```

Antes de publicar: cambia `appId` en `capacitor.config.json` por un identificador propio, usa `resources/icon-1024.png` como icono y, en App Store Connect, declara «No se recopilan datos».
