---
version: "alpha"
name: "Planilla RAS"
description: "Sistema de diseño del prototipo de la etapa cero del gemelo digital RAS: una planilla de calidad de agua en pantalla, sobria y legible, donde cada dato se puede seguir hasta el mensaje que lo trajo."
colors:
  canvas: "#F5F6F7"
  sheet: "#FFFFFF"
  inset: "#EEF0F2"
  ink: "#1A1D21"
  ink-2: "#4A5058"
  ink-3: "#646B74"
  rule: "#DDE1E5"
  rule-strong: "#C2C8CE"
  control-edge: "#7D858E"
  tinta: "#2F55B5"
  tinta-wash: "#E8EEFA"
  series: "#2F55B5"
  ok: "#1F7A3A"
  ok-wash: "#E6F3EA"
  delay: "#8A5A00"
  delay-wash: "#FBF1DC"
  fault: "#B42318"
  fault-wash: "#FCEBEA"
  canvas-dark: "#15181B"
  sheet-dark: "#1B1F23"
  inset-dark: "#23282D"
  ink-dark: "#E9ECEF"
  ink-2-dark: "#B5BCC4"
  ink-3-dark: "#9AA2AB"
  rule-dark: "#2E343A"
  rule-strong-dark: "#3E454C"
  control-edge-dark: "#6B747D"
  tinta-dark: "#8FA9F0"
  tinta-wash-dark: "#22304F"
  series-dark: "#7896E8"
  ok-dark: "#6FCF8E"
  ok-wash-dark: "#173524"
  delay-dark: "#E8B65A"
  delay-wash-dark: "#3A2E14"
  fault-dark: "#F08A80"
  fault-wash-dark: "#3F1D1B"
typography:
  title-lg:
    fontFamily: "Atkinson Hyperlegible Next"
    fontSize: 23px
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: -0.01em
  title-md:
    fontFamily: "Atkinson Hyperlegible Next"
    fontSize: 19px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.005em
  body-md:
    fontFamily: "Atkinson Hyperlegible Next"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-sm:
    fontFamily: "Atkinson Hyperlegible Next"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0em
  label-md:
    fontFamily: "Atkinson Hyperlegible Next"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  figure-row:
    fontFamily: "Atkinson Hyperlegible Next"
    fontSize: 19px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: 0em
    fontFeature: "\"tnum\" 1"
  caption:
    fontFamily: "Atkinson Hyperlegible Next"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: 0em
  mono-sm:
    fontFamily: "Atkinson Hyperlegible Mono"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
rounded:
  sm: 3px
  DEFAULT: 4px
  md: 6px
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
  rail: 288px
  sheet-max: 1440px
components:
  segmented:
    backgroundColor: "{colors.inset}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.DEFAULT}"
    height: 40px
  segmented-selected:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
  station-item:
    textColor: "{colors.ink}"
    padding: 12px
    rounded: "{rounded.DEFAULT}"
  station-item-selected:
    backgroundColor: "{colors.tinta-wash}"
    textColor: "{colors.ink}"
  reading-row:
    typography: "{typography.body-md}"
    height: 56px
  reading-row-selected:
    backgroundColor: "{colors.tinta-wash}"
  status-ok:
    backgroundColor: "{colors.ok-wash}"
    textColor: "{colors.ok}"
    rounded: "{rounded.sm}"
  status-delay:
    backgroundColor: "{colors.delay-wash}"
    textColor: "{colors.delay}"
    rounded: "{rounded.sm}"
  status-fault:
    backgroundColor: "{colors.fault-wash}"
    textColor: "{colors.fault}"
    rounded: "{rounded.sm}"
  status-neutral:
    backgroundColor: "{colors.inset}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.sm}"
  payload:
    backgroundColor: "{colors.inset}"
    textColor: "{colors.ink}"
    typography: "{typography.mono-sm}"
    rounded: "{rounded.DEFAULT}"
    padding: 12px
---

# Planilla RAS

## Overview

**Quién la usa.** El equipo del proyecto, que en la etapa cero necesita saber dos cosas: si los datos llegan bien desde el broker y cómo se ve el agua de un estanque a lo largo del tiempo. Más adelante, el piscicultor, que revisa el estado del agua desde el celular junto a los tanques.

**Qué tiene que lograr.** Elegir un estanque y leer sus variables en segundos; comprobar que la ingesta funciona, cuántos mensajes llegaron y cuáles se rechazaron y por qué; seguir cualquier valor hasta el mensaje original que lo trajo.

**Cómo se siente.** Como la planilla de calidad de agua que se llena en una granja: filas por parámetro, columnas que se alinean, tinta azul sobre papel, nada de decoración. Denso pero tranquilo; preciso sin ser frío.

**Firma.** La traza del dato. Cada lectura de la planilla enlaza con el mensaje MQTT que la produjo, que se abre con la clave correspondiente resaltada. Es la forma visible de la regla central del prototipo: se guarda siempre el mensaje original.

**Defaults rechazados.**

1. Cuadrícula de tarjetas iguales con sombra suave: se reemplaza por una sola hoja de trabajo con regiones separadas por filetes.
2. Recuadros de número grande con etiqueta pequeña: se reemplazan por la planilla, una fila por variable, con valor, hora, tendencia y extremos del rango.
3. Acento «agua» verde azulado usado para todo: se reemplaza por tinta azul solo para selección, foco y la serie de datos, y colores de estado reservados.
4. Fuente del sistema: se reemplaza por Atkinson Hyperlegible, diseñada para distinguir caracteres parecidos (0 y O, 1, l e I), lo que importa al leer cifras en un celular junto a un tanque.

## Colors

Cada color tiene un trabajo y solo uno. Los pares de texto se verificaron con `contrast.mjs` de la skill design-md-architect; todos cumplen WCAG 2.2 AA.

- **Superficies.** `canvas` es el plano de la página; `sheet` es la hoja donde vive el contenido; `inset` es lo hundido: controles segmentados, código, encabezados de tabla. Mismo tono frío, solo cambia la luminosidad.
- **Tinta.** `ink` para texto principal (16,91:1 sobre `sheet`), `ink-2` para texto de apoyo (8,14:1), `ink-3` para metadatos y horas (5,38:1 sobre `sheet`, 4,98:1 sobre `canvas`, 4,71:1 sobre `inset`).
- **Filetes.** `rule` separa regiones sin llamar la atención; `rule-strong` marca el borde de una región activa; `control-edge` dibuja el borde de los controles (3,73:1 sobre `sheet`, 3,27:1 sobre `inset`, por encima del 3:1 de WCAG 1.4.11).
- **Acento `tinta`.** Selección, foco y enlaces (6,8:1 sobre `sheet`; 5,84:1 sobre `tinta-wash`). Nunca en áreas grandes: la fila seleccionada usa `tinta-wash` y una barra lateral de 3 px en `tinta`.
- **Serie.** `series` es la línea de datos. En oscuro usa `series-dark` (#7896E8), porque la tinta de texto oscura (#8FA9F0) queda fuera de la banda de luminosidad para marcas que exige el validador de dataviz; `series-dark` pasa todas las comprobaciones.
- **Estado, reservado.** `ok` (reciente, válido, conectado), `delay` (con retraso), `fault` (cuarentena, desconectado, error). Siempre con texto y con icono; nunca solos. Sus fondos `*-wash` mantienen el texto sobre 4,5:1 (ok 4,70; delay 5,28; fault 5,70). Lo que no es un fallo (histórico, sin configurar, sin datos) usa el estado neutro, no ámbar.
- **Oscuro.** No es una inversión automática: cada token tiene su par `*-dark` elegido sobre `sheet-dark`. Texto principal 13,97:1, `ink-3-dark` 6,41:1, `tinta-dark` 7,18:1, estados entre 6,12:1 y 9,56:1.

## Typography

Una sola familia, Atkinson Hyperlegible Next (variable, 200 a 800), y su compañera Mono para lo que es texto de máquina: tópicos MQTT y mensajes originales. Escala de razón 1,2 desde 16 px, adecuada para una interfaz densa.

- `title-lg` (23 px, 650): nombre del estanque o de la vista. Uno por vista.
- `title-md` (19 px, 600): título de cada región. Sustantivos, nunca verbos.
- `body-md` (16 px): texto corriente y celdas de la planilla. Es el mínimo para cuerpo en el celular.
- `body-sm` (14 px) y `label-md` (14 px, 600): texto de apoyo, encabezados de columna y etiquetas de control, en minúscula inicial.
- `caption` (13 px): marcas de los ejes y notas de pie. Nunca para un dato que haya que leer.
- `figure-row` (19 px, 600, cifras tabulares): el valor de cada fila de la planilla. Tabulares porque las cifras se alinean en columna; un número suelto grande usaría cifras proporcionales.
- `mono-sm` (13 px): tópicos y mensajes originales.

Sin mayúsculas sostenidas, sin cursivas de énfasis, sin una palabra del título en otro color.

## Layout

Base de 4 px; todo espaciado es múltiplo de ella. Relleno simétrico.

```
Escritorio (≥1024 px)
┌───────────────────────────────────────────────────────────────────────┐
│ Gemelo digital RAS  Prototipo etapa cero   [Monitoreo|Ingesta]  estado tema
│ Origen [Broker real|Datos de prueba]  aviso del origen en una línea
├──────────────┬────────────────────────────────────────────────────────┤
│ Estaciones   │ Estanque 1                                frescura      │
│ (riel 288px) │ Montería, unidad productiva 1, tópico, última recepción │
│              │ Rango [24 h|7 días|30 días|Todo]                         │
│ Estanque 1 ▌ │ Planilla: variable, valor, medido, tendencia, mín y máx │
│ Estanque 3   │ Gráfico de la variable elegida   [Gráfico|Tabla]         │
└──────────────┴────────────────────────────────────────────────────────┘

Celular (375 px): una columna. El riel se vuelve un selector de estación arriba de la hoja; la planilla pasa a filas apiladas; el registro de mensajes pasa a lista.
```

- Alineación a la izquierda en todo el texto; cifras alineadas a la derecha dentro de su columna.
- El riel de estaciones tiene el mismo fondo que la página y lo separa un filete: navega, no compite con el contenido.
- Ancho máximo de la hoja: 1440 px. Líneas de texto corrido de menos de 80 caracteres.

## Elevation & Depth

Solo filetes. Es una herramienta densa y las sombras no agregan información. La única excepción es el panel lateral del mensaje original, que flota sobre la página con una sombra simple (`0 8px 24px rgb(0 0 0 / 0.12)`) y un velo, porque está en otra capa.

## Shapes

Esquinas casi rectas, como una planilla: 3 px en insignias de estado, 4 px en controles y filas seleccionadas, 6 px en la hoja y el panel. Nada redondeado del todo salvo el punto del indicador de conexión.

## Components

- **Control segmentado.** Para elegir entre opciones excluyentes y siempre visibles: vista (Monitoreo o Ingesta), origen, rango, gráfico o tabla, filtro de mensajes. Fondo `inset`; la opción elegida sube a `sheet` con borde `control-edge`. Altura de 40 px (objetivo táctil de 44 px con el margen).
- **Elemento de estación.** Nombre («Estanque 1»), sitio y unidad en `ink-3`, frescura con icono y texto. Elegido: `tinta-wash` y barra de 3 px en `tinta`; `aria-current="true"`.
- **Fila de planilla.** Variable con su unidad, valor en `figure-row`, hora de medición en `ink-3`, tendencia en el rango (línea de 2 px en `series`, sin ejes), mínimo y máximo del rango, y el enlace «Original» de la traza. Pulsar la fila elige la variable del gráfico.
- **Estado.** Icono más texto sobre `*-wash`. Cuatro: ok, delay, fault y neutral.
- **Gráfico.** Línea de 2 px sin suavizado, rejilla horizontal de 1 px en `rule`, sin leyenda (una sola serie: el título la nombra), tooltip con línea vertical que sigue al puntero, huecos donde faltan datos, y su vista de tabla. Al recargar mantiene el dibujo anterior con opacidad reducida.
- **Panel del mensaje original.** Lateral en escritorio, a pantalla completa en el celular. Muestra tópico, hora de recepción, estado, error y el mensaje en `payload`, con la clave de la lectura resaltada. Se cierra con Escape, con el botón «Cerrar» o tocando fuera; devuelve el foco a donde estaba.
- **Estados de datos.** Cada región declara carga (esqueleto solo en la primera carga), vacío (qué es, por qué está vacío, qué hacer), error (qué pasó y cómo seguir, con «Reintentar») y desactualizado.

## Do's and Don'ts

- Usar el color de estado solo cuando el dato es un estado, y siempre con icono y texto.
- Mostrar «Sin dato» cuando no hay lectura; nunca un cero ni un guion que parezca un valor.
- Decir la zona horaria una vez por vista, no en cada fila.
- Nombrar los títulos con sustantivos y los botones con verbos («Reintentar», «Cerrar»).
- No usar sombras para jerarquía, degradados, ni tarjetas idénticas en cuadrícula.
- No usar mayúsculas sostenidas, ni cadenas unidas con punto medio, ni rayas.
- No poner un número sobre cada punto del gráfico, ni dos ejes verticales.
- No animar lo que se usa todo el tiempo; las transiciones de estado duran menos de 200 ms, con salida suave, y se desactivan con movimiento reducido.
- No ocultar información detrás del puntero: todo lo que muestra un tooltip está también en la tabla.

## Motion

Solo en respuesta a una acción: abrir el panel (180 ms, `cubic-bezier(0.23, 1, 0.32, 1)`), cambiar de opción en un control segmentado (120 ms de color). Nada entra con animación al cargar. Con `prefers-reduced-motion` se conservan los cambios de color y se quita el movimiento.

## Iconography

Lucide, trazo de 1,75 px, 16 px junto a texto. Solo donde agrega significado: estados (círculo con marca, reloj, triángulo, círculo vacío), cerrar y la traza. Ningún icono va solo sin texto o sin nombre accesible.
