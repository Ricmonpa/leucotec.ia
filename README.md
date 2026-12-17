<div align="center">

<img src="public/logo-leucotec.png" alt="Grupo Leucotec" height="56" />

# Cotizador y Simulador de ROI · Grupo Leucotec

**Automatización del proceso de cotizar campañas de vacunación corporativa.**<br/>
El producto final es la cotización: un documento ultradetallado que el cliente firma.

[Simulador](https://leucotec.ia.potenttial.site/) · [Cotizador para vendedores](https://leucotec.ia.potenttial.site/cotizador) · [Guía de venta](https://leucotec.ia.potenttial.site/guia)

<sub>Hecho por <b>N3 · Thinktech IA Laboratory</b></sub>

</div>

---

> [!WARNING]
> **Este repositorio es público.** Antes de escribir una sola línea, lee [Reglas de confidencialidad](#-reglas-de-confidencialidad). Los costos de compra de Leucotec jamás pueden llegar al código, al bundle, a un comentario ni a un mensaje de commit. Las llaves, tampoco: con el token de la paquetería se generan guías a nombre de Grupo Leucotec.

## Índice

- [Qué es esto](#-qué-es-esto)
- [Cómo encajan las piezas](#-cómo-encajan-las-piezas)
- [Arranque rápido](#-arranque-rápido)
- [Rutas](#-rutas)
- [Estructura del proyecto](#-estructura-del-proyecto)
- [El modelo de cálculo](#-el-modelo-de-cálculo)
- [Venta sin servicio y envíos](#️-venta-sin-servicio-y-envíos)
- [Reglas de confidencialidad](#-reglas-de-confidencialidad)
- [Integración con Google Sheets](#-integración-con-google-sheets)
- [Formatos de enlace](#-formatos-de-enlace)
- [Despliegue](#-despliegue)
- [Antes de hacer push](#-antes-de-hacer-push)
- [Convenciones](#-convenciones)
- [Pendientes y deuda conocida](#-pendientes-y-deuda-conocida)

---

## 🎯 Qué es esto

Grupo Leucotec aplica campañas de vacunación dentro de empresas. Sus vendedores cotizan hoy con un Excel que armó Martin, el dueño, y que el equipo domina. Este proyecto automatiza ese proceso sin obligarlos a cambiar de herramienta.

El vendedor tiene **dos puertas**, y ambas terminan en **la misma cotización impresa**:

| Puerta | Para quién | Qué ofrece |
|---|---|---|
| **Sheet de Martin** (V10.4) | Vendedores que ya dominan el Excel | Su archivo de siempre, subido tal cual a Google Sheets, con un botón **IMPRIMIR COTIZACION** |
| **Cotizador en línea** (`/cotizador`) | Vendedores en visita, desde el celular | Mismo orden y colores que el Excel, semáforo de margen, historial y botón de imprimir |

Cada puerta cotiza **dos cosas distintas**, y el documento cambia según cuál sea:

| Tipo | Qué incluye | Qué desaparece |
|---|---|---|
| **Campaña con aplicación** | Enfermería por jornada, traslados, alimentación, insumos y manejo de RPBI | — |
| **Venta sin servicio** | El biológico, un contenedor calificado de red fría y el flete | Enfermería, traslados, insumos, y la nota de la NOM‑087: sin jornada de aplicación no se generan residuos |

Y dos herramientas **frente al cliente**:

| Herramienta | Qué hace |
|---|---|
| **Propuesta de retorno** (`/propuesta`) | El anexo de la cotización para un prospecto calificado. Recibe el mismo enlace (mismo folio, mismos renglones) y es de **sólo lectura**: su inversión es, al peso, el total de la cotización |
| **Simulador de ROI** (`/`) | Versión editable para una fase posterior de captación de leads. Traduce la vacunación de "gasto médico" a "continuidad operativa": cuánto pierde la empresa por ausentismo, cuánto cuesta protegerse al año y cuál es el ahorro neto |

---

## 🧭 Cómo encajan las piezas

```mermaid
flowchart LR
    subgraph Privado["🔒 Privado · detrás del login de Google"]
        SM["Sheet de Martin<br/>(copia fiel V10.4)"]
        SC["Sheet construido<br/>costos · historial · semáforo"]
    end

    subgraph Publico["🌐 Público · Vercel"]
        CZ["/cotizador<br/>vendedores"]
        CT["/cotizacion<br/>documento imprimible"]
        PR["/propuesta<br/>retorno · sólo lectura"]
        SIM["/<br/>simulador de ROI (leads)"]
        API["/api/flete<br/>servidor · guarda el token"]
    end

    PQ(["📦 Paqueterías<br/>DHL · Estafeta · FedEx · Paquetexpress"])

    SM -- "botón IMPRIMIR<br/>(solo precios de venta)" --> CT
    CZ -- "Imprimir cotización" --> CT
    CZ -- "producto, dosis, precio" --> SC
    SC -- "OK / REVISAR<br/>(nunca el costo)" --> CZ
    SM -- "VER RETORNO" --> PR
    CZ -- "Ver retorno" --> PR
    CT <-->|"mismo enlace,<br/>mismo folio"| PR
    SIM -- "PDF cierra con<br/>la cotización" --> CT
    CZ -- "CP destino" --> API
    SM -- "menú Consultar flete" --> API
    API <-->|"tarifas reales"| PQ
```

La idea central: **una sola cotización, varias puertas.** Si cada puerta armara su propio documento, en un mes dejarían de coincidir. Cualquier renglón nuevo se agrega en un solo lugar (`CotizacionDetallada.tsx`) y aparece en todas.

---

## 🚀 Arranque rápido

**Requisitos:** Node 20 o superior.

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # typecheck + build de producción en ./dist
npm run preview    # sirve el build localmente
npm run lint
npm test           # 64 pruebas: logística, empaques, flete y cotización impresa
```

Para probar la cotización impresa sin pasar por una hoja, abre `/cotizacion?c=…` con un enlace generado desde `/cotizador` (botón **Imprimir cotización**).

**Para probar la consulta de flete en local** necesitas un archivo `.env` en la raíz (está ignorado por git; copia `.env.example`):

```bash
ENVIA_TOKEN=…          # token de envia.com, del panel en Configuración → API
ENVIA_BASE_URL=https://api.envia.com
```

`vite.config.ts` monta las funciones de `api/` en el servidor de desarrollo. En producción las sirve Vercel; sin ese puente, `/api/flete` no existiría en local y no habría forma de probar la pantalla contra la paquetería de verdad.

```bash
npx vite-node prueba-flete.mts   # consulta real, de punta a punta, sin abrir el navegador
```

---

## 🗺️ Rutas

| Ruta | Componente | Registro previo | Audiencia |
|---|---|:---:|---|
| `/` | `Simulator` (vía `EntradaSimulador`) | ✅ nombre y correo | Prospectos y clientes |
| `/cotizador` | `Cotizador` | — | Vendedores de Leucotec |
| `/cotizacion?c=…` | `PaginaCotizacion` | — | Vendedores (lo imprimen para el cliente) |
| `/propuesta?c=…` | `PaginaPropuesta` | — | Prospecto calificado (anexo de la cotización) |
| `/guia` | `public/guia/index.html` | — | Guía de venta estática |
| `/n3` | `public/n3/index.html` | — | Diapositiva del mapa de herramientas |

El ruteo es deliberadamente mínimo: `App.tsx` lee `window.location.pathname`. No hay router; agrega uno sólo si las rutas crecen.

---

## 📁 Estructura del proyecto

```
src/
├── App.tsx                        Ruteo por pathname y entrada del simulador
├── lib/
│   ├── calculations.ts            ⚙️  Motor puro: ROI, amortización, logística multi-sede
│   ├── cotizacionImprimible.ts    📄 Modelo de la cotización + codificación del enlace
│   ├── propuestaRoi.ts            📈 Cotización → simulación de ROI que cuadra al peso
│   ├── cotizador.ts               📡 Envío al Sheet privado y lectura del semáforo
│   ├── enlaceCotizacion.ts        🔗 Enlace Sheet → simulador de ROI
│   ├── catalogoProductos.ts       💉 Productos y PRECIOS DE VENTA (nunca costos)
│   ├── insumosCatalogo.ts         🧤 Cantidades de insumos por dosis y manejo de RPBI
│   ├── empaquesEnvio.ts           ❄️  Cajas calificadas, capacidades y filtro de cadena fría
│   ├── fleteEnvia.ts              🚚 Qué tarifa se puede ofrecer y cuál no, con su motivo
│   ├── fleteLocal.ts              🛻 Transporte propio: $25/km de ida, radio de 20 km
│   ├── envio.ts                   📦 Estado del envío y cliente de /api/flete
│   └── lead.ts                    📝 Registro de prospectos del simulador
├── hooks/
│   ├── useRoiCalculator.ts        Estado del simulador y catálogo de enfermedades
│   └── useCountUp.ts              Animación de cifras con salvavidas de pestaña en segundo plano
└── components/
    ├── Cotizador.tsx              /cotizador
    ├── PaginaCotizacion.tsx       /cotizacion
    ├── PaginaPropuesta.tsx        /propuesta (sólo lectura)
    ├── CotizacionDetallada.tsx    El documento. Un solo lugar para todos los renglones
    ├── BloqueEnvio.tsx            Contenedor y flete de la venta sin servicio
    ├── SedesCampana.tsx           Captura de hasta 4 sedes (compartido)
    ├── ui/Field.tsx               Campo numérico que nunca emite NaN
    └── …                          Piezas del simulador (KPIs, gráfica, alertas)

api/
├── flete.ts                       Consulta a las paqueterías. Aquí vive el token
└── ping.ts                        Función mínima de diagnóstico (ver Despliegue)

apps-script/
├── cotizador-v10-4.gs             Script de la copia fiel del Excel de Martin
├── envio-v10-4.gs                 Bloque de venta sin servicio de esa misma hoja
└── cotizador.gs                   Porción "Cotizar" del Sheet construido desde cero

public/
├── guia/  n3/                     Páginas estáticas
└── logo-leucotec.png
```

---

## 🧮 El modelo de cálculo

### Logística: réplica celda por celda del Excel de Martin

`calcularLogistica` en `src/lib/calculations.ts` reproduce su hoja. **Si cambias una constante, el margen deja de cuadrar con su Excel.**

| Concepto | Regla | Celda en su Excel |
|---|---|---|
| Enfermera por jornada | $600 local de 1 a 4 h · $800 local de más de 4 h · $801 foránea | `G30` |
| Total enfermeras | tarifa × enfermeras por día × jornadas | `J30` |
| Prueba COVID del equipo | $335, **una vez por sede**, no por jornada | `H38` |
| Viáticos | transporte + comidas + prueba COVID | `J38` |
| Insumos por dosis | $18.073, el **promedio** de sus tres escenarios de volumen. **Ya incluye botes y servicio de RPBI** | `L38` → `Insumos!B37` |
| Logística total | suma de las hasta 4 sedes | `N42` |

Detalles que ya costaron bugs:

- **Hasta 4 sedes que operan al mismo tiempo.** Cada una lleva su propio equipo: los días **no se suman** entre sedes.
- **Comirnaty en cajas de 10:** se puede capturar en dosis o en cajas (hoja: columna UNIDAD `I5:I12`; web: botón *Cajas de 10*). La caja multiplica dosis y costo por 10 y divide el precio, así que 2 cajas a $9,500 y 20 dosis a $950 dan el mismo importe, costo, insumos y semáforo. La cotización siempre sale en dosis.
- **Reparto de dosis:** la primera sede con dosis en 0 absorbe las que no se asignaron a las demás.
- **La logística es costo y se cobra dentro del precio por dosis** (confirmado por Martin, 14 sep 2026). No va como cargo aparte: el gran total del Excel (H17) suma sólo vacunas, y la logística entra al costo (F17) para que el semáforo verifique que el precio la cubre. En la cotización, los renglones de operación dicen **Incluido** y se aclara que no hay cargos adicionales.

### Caso de referencia (prueba de regresión)

Es el ejercicio que Martin capturó en su propio archivo. **Cualquier cambio al motor debe seguir dando esto:**

| Entrada | Resultado esperado |
|---|---|
| 30 dosis de Fluzactal Tetra a $405 · sede LOCAL de 1 a 4 h · 1 enfermera · 1 jornada · transporte $800 · comidas $0 | enfermeras **$600** · viáticos **$1,135** · insumos **$542.19** · logística **$2,277.19** · precio **$12,150** · semáforo **ok** |

### Simulador de ROI

Modelo determinista de valor esperado, defendible ante un CFO:

1. **Población en riesgo** = plantilla × % objetivo.
2. **Casos esperados** = población × tasa de contagio.
3. **Costo por caso** por dos vías: días de ausencia × costo del día, más atención médica.
4. **Inversión amortizada** a los años que protege cada vacuna. Es la práctica estándar de economía de la salud: Zóster protege ~10 años y cargarlo a un solo ejercicio lo castigaría injustamente.
5. **Efecto fiscal** (LISR art. 28 fr. XXX): la deducción reduce la **base**, no el impuesto → `inversión × 53% × 30%`.

Todo supuesto es un parámetro editable: el vendedor debe poder justificarlo.

---

## ❄️ Venta sin servicio y envíos

Leucotec también vende biológico solo, sin jornada de vacunación. Ahí no hay enfermería ni insumos: hay **un contenedor calificado y un flete**. Todo lo de esta sección lo confirmó Leucotec entre el 1 y el 2 de diciembre de 2026.

### Las cajas calificadas

| Caja | Precio de venta | Medidas | Peso | Cadena de frío | ¿Por paquetería? |
|---|---:|---|---:|---:|:---:|
| Caja 3 | $292.31 | 35 × 25 × 24 cm | 4 kg | 24 h | ❌ |
| Caja 4 | $644.62 | 42 × 33 × 27 cm | 7 kg | 48 h | ✅ |
| Caja 6 | $753.85 | 45 × 34 × 32 cm | 16 kg | 82.9 h | ✅ |

**La Caja 3 no va por paquetería.** Sólo sostiene la cadena de frío unas 24 a 30 horas; si la entrega se retrasa, el biológico se pierde. Cuando el envío es foráneo el sistema se brinca a la Caja 4, aunque el pedido quepa en la 3. En pantalla aparece deshabilitada.

Las capacidades por vacuna viven en `CAPACIDAD_POR_VACUNA`. **Lo que Leucotec no documentó no recibe caja por omisión**: devuelve `null` y el vendedor la elige a mano. Meter biológico en una caja a ojo es peor que preguntar.

> **El peso que cobran no es el que pesa.** Las paqueterías cobran por el mayor entre el peso real y el volumétrico, `(alto × ancho × largo) / 5000`. Manda el volumen en las cajas 3 y 4, y el peso real en la 6. Por eso hacen falta las medidas exteriores de la caja **cerrada y cargada**, no su capacidad interior.

### La regla que no se negocia: el filtro de cadena de frío

De quince tarifas reales a Mérida con una Caja 4, **nueve llegan tarde — y entre ellas están las cinco más baratas.** La más barata de todas costaba $200 y tardaba de 2 a 3 días, contra 48 horas de autonomía de la caja. Un vendedor que escoge por precio manda el biológico a la basura.

Por eso `evaluaOpciones` sólo ofrece los servicios que entregan dentro de la autonomía de la caja. Dos decisiones que lo sostienen:

- **Siempre el peor caso.** La paquetería dice `"1-4 días"` en el texto y `dateDifference: 2` en el campo de fecha. El número es la fecha prometida, o sea el mejor caso. Se toma el mayor de los dos: el día que se tarde lo máximo que advirtió, la caja tiene que aguantar.
- **Las descartadas no se esconden.** Se devuelven con su motivo escrito. Si el vendedor ve que falta la barata y nadie le dice por qué, deja de confiar en la herramienta.

### Nadie se mueve a una sucursal

La paquetería informa en `dropOff` quién tiene que moverse, y son **tres** casos, no dos:

| `dropOff` | Significa | Quién se mueve |
|:---:|---|---|
| `0` | Puerta a puerta | Nadie |
| `1` | Sucursal a puerta | **Leucotec** lleva la caja |
| `2` | Puerta a sucursal | **El cliente** va por ella |

Sólo se sugiere `0`. El reloj de la cadena de frío empieza al **cerrar la caja**, no al recogerla: el traslado, la fila y la espera en mostrador se comen horas de las que la caja tiene para llegar. En la consulta real, la de sucursal ahorraba veintisiete pesos a cambio de gasolina, del tiempo de una persona y de horas de autonomía.

Esto importa más de lo que parece **porque los nombres no avisan**. Paquetexpress devuelve tres servicios llamados idénticamente *"Paquetexpress Standard"*: $211 puerta a puerta, $209 que obliga a Leucotec a llevarla y $232 que obliga al cliente a recogerla. En pantalla el vendedor no podría distinguirlos.

### Lo que la venta sin servicio apaga de la campaña

Este modo no es una campaña con menos renglones: es otra venta. Arrastrar piezas de la campaña hacia ella no es cosmético, **rompe los números**. Lo reportó Beatriz Robles el 17 de diciembre de 2026 — *"ajustar los márgenes ya que solo son envíos de biológicos, salen todos negativos derivado a que se consideran para campaña"*— y tenía razón por partida doble.

| Pieza | En campaña | En venta sin servicio | Por qué |
|---|---|---|---|
| Logística en el costo (`F15`) | `=N42` | **0** | Enfermeras, viáticos e insumos de aplicación no existen en esta venta. Cargarlos al costo hundía el margen a negativo **siempre**, no a veces |
| Costo de un día de ausencia (`B46`) | Se captura | **Se apaga y se marca "no aplica"** | Mide lo que cuesta que un empleado falte. Aquí nadie falta de nada |
| Retorno de la inversión (`B52` y el botón web) | Enlace al simulador | **No se ofrece** | El retorno se calcula con las ausencias que evita la campaña. Sin campaña, el número sería inventado |
| Semáforo de dosis por sede (`I17`) | Se exige que cuadren | **Se omite** | No hay sedes. La hoja se quedaba clavada en *"revisar dosis por sede"* para siempre |

**El valor no se borra, se apaga.** `B46` conserva lo capturado y sólo cambia de color y de etiqueta: el vendedor puede volver a campaña en el mismo minuto sin recapturar nada.

> **El margen se mide sobre el biológico, no sobre el envío.** El costo de compra de las cajas calificadas **no existe en ningún lado del libro** — no está en `Costos` ni en `Insumos` —, y el flete es un paso a través. Meterlos al margen con un costo inventado daría un número más bonito y más falso. Cuando Leucotec entregue el costo de las cajas, entran los dos lados de la resta; mientras tanto, el margen dice la verdad sobre lo único cuyo costo se conoce.

### Local, local sin contenedor y foráneo

| | Local | Local sin contenedor | Foráneo |
|---|---|---|---|
| Hasta | 20 km | 20 km | más de 20 km |
| Quién lo lleva | Transporte propio de Leucotec | Transporte propio de Leucotec | DHL, Estafeta, FedEx o Paquetexpress |
| Cómo se cobra | $25 por kilómetro, **sólo ida** | $25 por kilómetro, **sólo ida** | Tarifa consultada, o capturada a mano |
| Contenedor | Caja calificada, se le vende al cliente | **Ninguno** | Caja calificada, se le vende al cliente |
| De dónde salen los km | **Los captura el vendedor** | **Los captura el vendedor** | — |

**Por qué existe el modo sin contenedor.** Cuando Leucotec entrega en mano dentro de la ciudad lleva su propia hielera y se la trae de regreso. Cobrarle al cliente una caja calificada sería cobrarle algo que no se lleva. Lo pidió el equipo el **17 de diciembre de 2026**: *"Agregar sin contenedor para los casos de entregas locales, en las que BISERMA realiza la entrega de forma directa."*

> **No hay foráneo sin contenedor, y es a propósito.** En paquetería el biológico viaja solo, sin nadie que lo vigile, y la caja calificada es lo único que sostiene la cadena de frío. Permitirlo sería dejar que un vendedor mande vacuna a echarse a perder para ahorrarse un renglón. Si alguien pide esa combinación, la respuesta es no.

Pasado el radio, `fleteLocal` no cobra más caro: devuelve que **no aplica**, porque ese envío no es un local costoso sino uno de paquetería y se calcula de otra forma.

> **Una comparación incómoda, y es correcta.** Veinte kilómetros al límite del radio cuestan **$500**. Mandar una Caja 4 a Mérida por Estafeta Express costaba **$395** ese mismo día. Veinte kilómetros salen más caros que mil quinientos. Es la regla de Leucotec y se respeta; hay una prueba que lo deja clavado para que nadie lo "corrija" pensando que es un bug.

Los kilómetros se capturan a mano a propósito: calcular la distancia sola desde el domicilio exige un servicio de mapas de paga, y se dejó fuera para que esta parte cupiera en el alcance contratado. El día que estorbe, lo único que cambia es de dónde sale el número.

### El automático propone, el vendedor decide

La celda de captura manual **nunca se esconde**, y lo capturado manda sobre lo calculado. No es un respaldo, es la pieza principal:

- Leucotec manda sus foráneos por un **operador logístico**, que les cobra un precio distinto al de mostrador. El número de la API es referencia, no factura.
- La carga consolidada no está en el catálogo del agregador. Se verificó: **Castores no aparece ni una vez**.
- Si la paquetería se cae, sin esa celda nadie podría cotizar un envío ese día.

### El flete tiene hora

Las tarifas y los tiempos cambian durante el día. Se comprobó en vivo: por la mañana Paquetexpress a Mérida decía 1 a 2 días y pasaba el filtro a $209; por la tarde, pasada la hora de corte, la misma consulta decía 3 días y quedaba descartada por cadena de frío. **No cambia sólo el precio: cambia si el envío es seguro.**

Por eso toda cotización con flete sale con la hora en que se calculó, en formato de 24 horas — un `6:40` sin a.m. ni p.m. mal leído es un error de doce horas — y el flete se vuelve a consultar al enviar la cotización.

### Caso de referencia del módulo

| Entrada | Resultado esperado |
|---|---|
| 20 Gardasil 9 · CDMX (03230) → Mérida (97000) · foráneo | **Caja 4** · sugerida **Paquetexpress Standard $211**, 1-2 días, puerta a puerta · **6 viables, 9 descartadas** |
| 20 Gardasil 9 · local · 12 km | **Caja 4** · flete **$300** |
| 20 Gardasil 9 · local · 25 km | fuera del radio: ese envío va por paquetería |

Las pruebas corren contra respuestas **reales** guardadas en `src/lib/__fixtures__/tarifasMerida.ts`, sin tocar la red. Si la lógica cambia, esas tarifas no.

---

## 🔐 Reglas de confidencialidad

Este repo es **público** y todo lo que llega al navegador se puede inspeccionar. Estas reglas no se negocian:

1. **Los costos de compra viven sólo en los Sheets privados.** Nunca en `src/`, en `apps-script/`, en un comentario, en un ejemplo ni en un mensaje de commit.
2. **Tampoco márgenes ni costos totales de ejemplo.** Con el margen y el precio, el costo de compra se despeja con una resta.
3. **El semáforo sólo regresa `OK` o `REVISAR`.** Nunca el costo ni el porcentaje de margen. Por la misma razón que el punto 2.
4. **Sólo viajan precios de venta** en los enlaces (`/cotizacion?c=`, enlace al ROI).
5. **Hojas de cálculo y documentos del cliente no entran al repo.** El `.gitignore` bloquea `*.xlsx`, `*.xls`, `*.xlsm`, `*.xlsb`, `*.docx`, `*.doc` y `*.pdf`. No lo aflojes.
6. **Las llaves viven en variables de entorno, nunca en el código.** `.env` y `.env.*` están ignorados. El token de la paquetería permite **generar guías a nombre de Grupo Leucotec**: una llave aquí es un cargo a su cuenta.
7. **Ninguna variable con llaves lleva el prefijo `VITE_`.** Vite mete al paquete del navegador todo lo que empiece así, y quedaría a la vista de quien abra el inspector. Por eso la consulta de flete sale del servidor y no de React.

Martin les oculta los costos a sus propios vendedores. Respetamos esa decisión en cada herramienta.

---

## 📊 Integración con Google Sheets

Hay dos hojas privadas, cada una con su Apps Script. **Pide acceso a Ricardo**: sus IDs y enlaces no se publican aquí.

### Copia fiel del Excel de Martin (V10.4)

Su archivo convertido a Sheets **sin reconstruir nada**. De la fila 1 a la 42 es intocable; lo nuestro vive debajo:

- **Filas 43–44:** condiciones de pago y folio.
- **Filas 45–48:** datos del cliente.
- **Fila 50:** botón **IMPRIMIR COTIZACION** (`COTIZACIONURL`).
- **Fila 52:** enlace al simulador de ROI (`ENLACEROI`).
- **Filas 54–62:** bloque de **venta sin servicio** — tipo de cotización, modo de envío (local, local sin contenedor o foráneo), kilómetros, código postal, contenedor, flete y detalle.
- **Menú** *Leucotec*: *Cotización nueva*, *Actualizar contenedor y envío*, *Consultar flete de paquetería* y *Conectar con el simulador*, que rearma los bloques sin borrar lo capturado y aplica el candado.

Si el bloque de envío no convence, **se borra y la hoja queda como estaba**: nada de lo que Martin usa a diario depende de él.

Código fuente: [`apps-script/cotizador-v10-4.gs`](apps-script/cotizador-v10-4.gs) y [`apps-script/envio-v10-4.gs`](apps-script/envio-v10-4.gs).

> **La consulta de flete pide un permiso nuevo.** Hasta ahora el script sólo tocaba la hoja; ahora también se conecta a un servicio externo. La primera vez que alguien corre el menú, Google pide autorización — es esperado, y lo concede el dueño de la cuenta, no quien despliega.

### Sheet construido desde cero

Tiene las pestañas `Costos`, `Catalogo`, `Cotizaciones`, `Resumen` y `Config`, y el receptor `doPost` que usa `/cotizador` para el **semáforo** y el **historial**.

### Lo que hay que saber antes de tocar un Apps Script

| Tema | Detalle |
|---|---|
| **Idioma de la hoja** | Están en es-ES: las fórmulas separan argumentos con **punto y coma**. Con coma devuelven `#ERROR!` |
| **Funciones personalizadas** | Reciben como argumentos **todas** las celdas de las que dependen, aunque no las usen. Sin eso, Sheets no las recalcula y el vendedor imprime la cotización anterior |
| **Protección** | Bloqueo duro por identidad: sólo los correos de `EDITORES` tocan fórmulas, y los vendedores sólo las celdas verdes. Sheets no tiene contraseñas |
| **Hojas ocultas** | Ocultar **no es un candado**: cualquier editor las vuelve a mostrar. La protección impide escribir, no leer |
| **Despliegue** | Los scripts se pegan a mano en *Extensiones → Apps Script*. El `.gs` del repo es la fuente de verdad: mantenlos iguales |
| **Nada de cachés** | El contenedor se **escribe** en su celda desde el menú, no se calcula con una fórmula personalizada: Sheets las guarda en caché y acabaría mostrando la caja de la cotización anterior. Es el mismo error que ya costó folios repetidos |
| **Convención de color** | Verde fuerte = elegir de una lista · verde claro = escribir el valor · gris = se calcula solo. Viene del Excel de Martin y se respeta en `/cotizador` |

---

## 🔗 Formatos de enlace

### Cotización imprimible — `/cotizacion?c=<base64url>`

JSON codificado en base64 URL-safe. Se descartó un formato con separadores porque las descripciones del catálogo de Martin traen comas, dos puntos y acentos. Las llaves son cortas porque el enlace se arma dentro de una celda.

```jsonc
{
  "f": "COT-20260913-1203",           // folio
  "c": "Grupo Ejemplo",               // cliente
  "e": 120,                           // plantilla
  "l": [["Fluzactal Tetra", 30, 405]],// producto, dosis, precio de venta
  "s": [["CDMX", 30, 0, 0, 1, 1, 800, 0]],
  //      destino, dosis, foránea(1/0), jornada larga(1/0),
  //      enfermeras/día, jornadas, transporte, comidas
  "cl": 0,                            // cobrar logística (1/0)
  "d": 1300,                          // costo de un día de ausencia (sólo lo usa /propuesta)

  // Sólo en la venta sin servicio. Si faltan, la cotización es de campaña:
  // un enlace viejo se sigue leyendo exactamente igual que antes.
  "tp": "p",                          // tipo: venta de producto sin servicio
  "ev": ["f", 0, "Caja 4", 644.62, 48, 211,
         "Paquetexpress Standard, 1-2 días",
         "Flete cotizado el 2 de diciembre de 2026 a las 11:02 h. …"]
  //      modo (l/s/f), kilómetros, contenedor, su precio, sus horas de
  //      cadena de frío, flete, servicio de paquetería y leyenda de vigencia
}
```

> La paquetería y la leyenda **sólo viajan cuando el monto es el que calculó el sistema**. Si el vendedor escribió su propio precio, imprimir *"Paquetexpress, día siguiente"* sería afirmar algo que ya no es cierto.

Modelo y codificación: `src/lib/cotizacionImprimible.ts`.

### Propuesta de retorno — `/propuesta?c=<base64url>`

**El mismo parámetro `c` que la cotización.** Para pasar de una a otra basta cambiar la ruta. `src/lib/propuestaRoi.ts` convierte la cotización en una simulación:

- Cada renglón se asigna a su enfermedad con `enfermedadDeProducto` (sin distinguir acentos: la hoja escribe "solo A" y el catálogo "sólo A"). Los renglones de la misma enfermedad se juntan.
- `% en riesgo = dosis / plantilla` y `precio = importe / dosis`, para que el motor reconstruya exactamente las dosis y el importe. La plantilla nunca es menor a la mayor cantidad de dosis.
- Un producto sin modelo de riesgo entra **sólo como inversión**, sin ahorro. Es la opción conservadora.
- La página compara `resultado.inversionTotal` contra el total de la cotización y avisa si no cuadran.
- Si `d` viene en 0 se usa la referencia de $1,300 y la página lo dice.

### Simulador de ROI — `/?…`

```
?empresa=Grupo+Ejemplo&emp=400&dia=1300
&v=Vaxigrip Tetra:400:440,Prevenar 20:400:1800
&log=0
&sedes=CDMX:400:local:mas4:2:3:1500:0|Toluca:120:foranea:mas4:1:2:3000:450
```

Los enlaces del formato anterior, con una sola sede (`dias`, `enf`, `via`, `sede`, `hrs`), se siguen leyendo. Lógica en `src/lib/enlaceCotizacion.ts`.

---

## ☁️ Despliegue

- **Vercel**, con despliegue automático en cada push a `main`.
- `vercel.json` reescribe `/guia` y `/n3` a sus páginas estáticas, y todo lo demás a `index.html` (SPA).
- Dominio: **`leucotec.ia.potenttial.site`** → proyecto **`leucotec-ia-apxl`**. Ojo: hay **dos proyectos de Vercel colgando del mismo repositorio**, y el otro (`leucotec-ia.vercel.app`) no lo usa nadie. Las variables de entorno van sólo en el que sirve el dominio real.

### Variables de entorno

| Variable | Para qué |
|---|---|
| `ENVIA_TOKEN` | Token de envia.com. **Sin él, `/api/flete` responde "Falta configurar el token"** |
| `ENVIA_BASE_URL` | `https://api.envia.com` |
| `CLAVE_FLETE` | Opcional. Si se define, las peticiones que no vengan del sitio de Leucotec deben mandarla en `X-Clave-Flete`. La hoja la guarda en las propiedades del script; el navegador no puede guardar ninguna, así que a la página se la reconoce por su origen |

Vercel **no aplica variables nuevas a un despliegue ya hecho**: hay que volver a desplegar.

### Las funciones de `api/`: tres trampas que ya costaron un día

1. **Firma clásica de Node.** La firma moderna con `Request` y `Response` del estándar web falló con `FUNCTION_INVOCATION_FAILED`: la función ni siquiera arrancaba. Usa `(peticion, respuesta)`.
2. **Los imports relativos llevan extensión `.js`**, aunque el archivo sea `.ts`. El proyecto es de módulos ES y ahí Node la exige; sin ella la función muere al arrancar. Aplica también a los imports **de tipo**: Vercel no distingue.
3. **`process` se declara dentro de la función.** Vercel compila cada una con su propia configuración y no toma la del proyecto, así que depender de los tipos de Node instalados deja el build quejándose en cada despliegue.

El error `FUNCTION_INVOCATION_FAILED` **no dice qué archivo faltaba**. Para eso existe [`api/ping.ts`](api/ping.ts), que no importa nada: si `ping` responde y la otra no, el runtime está bien y el problema son los imports.

**Compatibilidad:** se usa **Tailwind v3 a propósito**, no v4. La v4 emite `oklch` y `@property`, que rompen en Chrome anterior a 111 y en Androids viejos, y los vendedores y clientes sí usan esos teléfonos. El `browserslist` es amplio por la misma razón.

---

## ✅ Antes de hacer push

```bash
npx tsc --noEmit                        # tipos del navegador
npx tsc -p tsconfig.api.json            # tipos de las funciones, con las reglas de Vercel
npm run build                           # build limpio
npm test                                # 64 pruebas
```

> `tsconfig.api.json` revisa **sólo** las funciones y los archivos que importan, con las reglas de Node. Si abarcara toda `src/lib`, exigiría extensiones en archivos que únicamente usa el navegador, que se empaquetan de otra forma.

0. **Lee los registros de Vercel después del despliegue.** El build puede decir *completed* y traer errores de TypeScript dentro: así se descubrieron las tres trampas de arriba.
1. **Audita el bundle.** Busca en `dist/assets/*.js` los costos de la hoja `Costos` (tómalos de la hoja, no los escribas en ningún archivo). **Tiene que salir vacío.**
2. **Verifica el caso de referencia** en `/cotizador`: logística **$2,277.19** y precio **$12,150**.
3. **Prueba en celular** con el viewport móvil: no debe haber scroll horizontal.
4. **Si tocaste un Apps Script, pégalo** en su proyecto y actualiza el `.gs` del repo.
5. **Si tocaste el módulo de envíos**, corre `npx vite-node prueba-flete.mts`: confirma que el token sigue vivo y que la paquetería no cambió su formato.

---

## ✍️ Convenciones

- **Español** en nombres de dominio, comentarios, textos de UI y mensajes de commit.
- **Los comentarios explican el porqué**, no el qué. Si una decisión costó un bug, déjalo escrito junto al código.
- **Commits** en español, en presente y describiendo el efecto: *"El total de la cotización ya no se sale de su recuadro"*.
- **Nada de NaN hacia el cálculo:** usa `ui/Field.tsx`, que convierte un campo vacío en 0.
- **Todo renglón de la cotización debe ser verdad.** Es un documento que el cliente firma: no se agregan servicios que Leucotec no haya confirmado.

---

## 🧩 Pendientes y deuda conocida

**Esperando respuesta de Leucotec**
- [ ] **Confirmar las horas de cadena de frío**: 24, 48 y 82.9. Venían en la primera versión de la lámina de cajas y la nueva ya no las trae. **Todo el filtro depende de ellas.**
- [ ] ¿La **Caja 3 sí se usa en local**? Nadie lo ha dicho. Hoy se permite, por deducción: si no sirve para paquetería pero existe y tiene precio, algo tiene que estar haciendo.
- [ ] **Cajas múltiples en un solo envío.** Lo pidió Beatriz el 17 de diciembre de 2026 y es la limitación más grave que queda: `cajaParaPedido` devuelve `null` en cuanto el pedido rebasa la Caja 6, así que **para un pedido de tamaño normal el módulo no propone nada**. 300 dosis de Comirnaty ya caen ahí. Bloqueado por las dos preguntas de abajo.
- [ ] **¿Las capacidades son dosis o cajas comerciales?** Comirnaty viene en caja de 10 viales. Si "Caja 6 = 12" son 12 cajas comerciales, 300 dosis salen en 3 cajas; si son 12 dosis, salen en 25. **No se programa con esta duda abierta.**
- [ ] Al partir el pedido, **¿se llenan cajas grandes y se remata con una chica, o van todas iguales?** Lo decide su almacén.
- [ ] **El costo de compra de las cajas calificadas.** No está en `Costos` ni en `Insumos`. Sin él, el margen del contenedor no se puede calcular y hoy se mide sólo sobre el biológico.
- [ ] Cuando la entrega es directa en CDMX, **¿se le cobra kilometraje al cliente o va sin costo?**
- [ ] Lo que realmente les cobra su **operador logístico**. Dos o tres envíos foráneos recientes con CP, peso, paquetería y monto bastan para calibrar.
- [ ] Erratas en las tablas de empaque de producto: Transferon no tiene caja para 201–209 unidades y su peso *baja* al pasar de 756; en Colagenart, "14 a 22" y "16 o más" se enciman.
- [ ] Renglones extra para la cotización (constancias, registro nominal, consentimiento informado…). **Nada se agrega sin confirmación.**
- [ ] Tratamiento de **IVA**. Hoy la cotización dice "No incluyen IVA", sin confirmar.
- [ ] Validar los precios de venta derivados del catálogo; sólo Shingrix y Gardasil vienen de Leucotec.

**Producto**
- [ ] Probar en la hoja el **camino completo de envío** con un producto que sí tenga capacidad documentada. La cotización cargada usa Fluzone, que no está en la tabla.
- [ ] La **cuenta de envia.com** es personal, no de Leucotec. En operación debería ser de ellos: el dueño de la cuenta paga las guías y figura como remitente.
- [ ] **Login en `/cotizador`** restringido a correos de Leucotec. Hoy cualquiera con el enlace lo abre; no ve costos, pero podría sondear el semáforo.
- [x] El semáforo web lee costos y margen mínimo de la **copia V10.4 de Martin** (`apps-script/semaforo-web.gs`); el historial sigue en el Sheet construido. Un producto sin costo responde REVISAR.
- [ ] El catálogo de `/cotizador` trae 21 productos; el Excel de Martin, 35. Faltan pediátricos, rotavirus y hexavalentes.
- [ ] El bloque de envío **sólo mira el primer renglón** de la cotización. Si se cotizan dos vacunas, la segunda no existe para el contenedor. Se resuelve junto con las cajas múltiples.
- [ ] `actualizarEnvio` **no corre solo**: no hay `onEdit`. El vendedor tiene que usar el menú después de cambiar el tipo o el modo. Un disparador simple no puede hacer `UrlFetch` y corre como quien edita, así que se dejó manual a propósito.

**Técnica**
- [ ] **Dos proyectos de Vercel sobre el mismo repositorio.** Cada push despliega los dos; un día alguien va a probar en uno mientras el cliente ve el otro.
- [ ] Las **columnas D:F de costos** están visibles en la hoja de Martin, bajo el letrero "Datos ocultos". Cualquier vendedor que abra el archivo los ve.
- [ ] Quitar "Margen real" del Sheet construido antes de compartirlo: revela el costo de compra.
- [x] Prueba automática del motor sobre `calculations.ts` (`npm test`).
- [ ] `npm run lint` reporta 4 errores preexistentes en `LeadGate.tsx` (`no-useless-escape`).
- [ ] `MaintenancePage.tsx` no se usa en ninguna ruta.
