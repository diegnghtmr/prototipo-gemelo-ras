# Pantallas del prototipo

Especificación por pantalla según la plantilla de la skill hci-interaction-design. Los códigos UI-NNN son los mismos en el mapa de navegación, en estas fichas y en el código. Los tokens y componentes están en `../DESIGN.md`.

## Mapa de navegación

```
UI-001 Monitoreo ──[pestaña Ingesta]──▶ UI-002 Ingesta
UI-002 Ingesta ──[pestaña Monitoreo]──▶ UI-001 Monitoreo
UI-001 ──[«Original» en una fila]──▶ UI-003 Mensaje original ──[Cerrar, Escape, fuera]──▶ UI-001 (foco en la fila)
UI-002 ──[elegir un mensaje]──▶ UI-003 Mensaje original ──[Cerrar, Escape, fuera]──▶ UI-002 (foco en el mensaje)
Cualquier vista ──[cambiar origen]──▶ la misma vista con el otro origen; la estación vuelve a la de defecto
Cualquier vista ──[API sin respuesta]──▶ misma vista, región en error con «Reintentar»; el estado del encabezado dice «Servicio sin respuesta»
```

La vista va en la dirección (`#/monitoreo`, `#/ingesta`), de modo que se puede enlazar y el botón Atrás del navegador funciona.

### UI-001 Monitoreo

- Tipo: navegación y consulta.
- Necesidad: S4 y S6 de la tarea; requisitos del documento del sistema sobre ver el estado del agua por estanque.
- Intención: elegir un estanque y leer cómo está cada variable ahora y en el rango elegido.
- Valor: una mirada a la planilla responde «cómo está el agua»; la fila lleva al gráfico y al mensaje original sin cambiar de pantalla.

Disposición: encabezado global (vistas, estado, tema) y franja del origen; riel de estaciones (o selector en el celular); hoja con el estanque, la fila de rango, la planilla y el gráfico.

| Componente | Especificación | Principio |
|---|---|---|
| Riel de estaciones | Lista de botones con `aria-current`; nombre, sitio y unidad, frescura con icono y texto | Proximidad y región común; el color nunca es la única señal (WCAG 1.4.1) |
| Rango | Control segmentado sobre la planilla y el gráfico; acota los dos | dataviz: un filtro arriba de todo lo que acota |
| Planilla | Una fila por variable; pulsar la fila elige la variable del gráfico | Reconocer antes que recordar; ley de Fitts (fila completa como objetivo) |
| Gráfico | Línea sin suavizado con huecos, tooltip con cruz, conmutador Gráfico o Tabla | dataviz: el tooltip no es la única vía al valor |

| Estado | Disparador | Qué se ve |
|---|---|---|
| Por defecto | Hay estaciones | Primera estación configurada con lecturas, o la primera |
| Vacío | El origen no tiene estaciones | «Todavía no llegan lecturas de este origen» y, para el broker real, cómo conectarlo (README) |
| Cargando | Primera consulta | Esqueleto con la forma de la planilla; recargas sin esqueleto, con el dibujo anterior atenuado |
| Error | El API no responde | Qué no se pudo cargar y «Reintentar» |
| Parcial | Una variable sin lectura | «Sin dato» en su fila, nunca cero |

Modelo de interacción: `<U>` elige «Estanque 3» en el riel. `<S>` marca la fila del riel, cambia el encabezado de la hoja y carga la planilla. `<U>` pulsa la fila «pH». `<S>` la marca como elegida y el gráfico muestra pH en el mismo rango. `<U>` pulsa «Original» en la fila. `<S>` abre UI-003 con la clave `ph` resaltada.

### UI-002 Ingesta

- Tipo: consulta.
- Necesidad: comprobar que el camino broker, ingesta y base funciona; revisar la cuarentena (reglas de calidad de la conciliación).
- Intención: saber cuántos mensajes llegaron, cuántos se rechazaron y por qué.
- Valor: el resumen responde «¿funciona?» antes de leer una sola fila; la cuarentena está a un toque.

Disposición: resumen del recorrido (recibidos, válidos, en cuarentena, lecturas guardadas, estaciones, primer y último mensaje); filtro Todos, Válidos o En cuarentena con conteo; lista de mensajes recientes.

| Estado | Disparador | Qué se ve |
|---|---|---|
| Vacío | Sin mensajes en el filtro | «Ningún mensaje en cuarentena» con lo que significa: todo lo recibido era válido |
| Cargando | Primera consulta | Esqueleto del resumen y de la lista |
| Error | El API no responde | Qué no se pudo cargar y «Reintentar» |

### UI-003 Mensaje original

- Tipo: diálogo (panel lateral).
- Intención: ver exactamente qué llegó, cuándo, por qué tópico y, si se rechazó, por qué.
- Valor: hace visible la regla de que se guarda siempre el original; desde una lectura se verifica su origen.

Muestra tópico, hora de recepción, estado con icono y texto, error si lo hay y el mensaje con sangría (o tal cual si no es JSON válido), con la clave de la lectura resaltada. Cierra con «Cerrar», Escape o tocando fuera, y devuelve el foco al elemento que lo abrió. Si el mensaje ya no existe: «Este mensaje no está en la base» y «Cerrar».
