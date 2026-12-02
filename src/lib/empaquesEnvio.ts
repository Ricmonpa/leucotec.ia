// ---------------------------------------------------------------------------
// Empaques de envío de Leucotec: cajas calificadas de red fría y cajas de
// cartón para producto que no requiere cadena de frío.
//
// Estos datos existen para calcular el flete. Las paqueterías cobran por el
// mayor entre el peso real y el peso volumétrico, así que necesitan las
// medidas EXTERIORES del bulto cerrado y cargado, no la capacidad interior.
//
// Los precios son de VENTA. Los costos de compra y los márgenes de Leucotec
// son información interna y no viven aquí: este repositorio es público.
//
// Fuente: Beatriz Robles, grupo N3_Leucotec, 1 de diciembre de 2026.
// Medidas y pesos confirmados por ella el mismo día, a las 11:14.
// ---------------------------------------------------------------------------

export interface CajaCalificada {
  /** Nombre con el que Leucotec la pide en almacén. */
  nombre: string;
  largoCm: number;
  anchoCm: number;
  altoCm: number;
  /** Peso de la caja cargada con geles, sin producto. */
  pesoKg: number;
  /** Precio de venta al cliente, sin IVA. */
  precioVenta: number;
  /** Horas de cadena de frío validadas por Leucotec. */
  horasCadenaFrio: number;
  /**
   * La Caja 3 NO se puede mandar por paquetería: sólo sostiene la cadena de
   * frío unas 30 horas, y si la paquetería se retrasa el biológico se pierde.
   * Regla textual de Leucotec, 1 de diciembre de 2026. En envío foráneo el
   * cotizador debe brincar a la Caja 4 aunque el pedido quepa en la Caja 3.
   */
  aptaParaPaqueteria: boolean;
}

export const CAJAS_CALIFICADAS: Record<string, CajaCalificada> = {
  caja3: {
    nombre: 'Caja 3',
    largoCm: 35,
    anchoCm: 25,
    altoCm: 24,
    pesoKg: 4,
    precioVenta: 292.31,
    horasCadenaFrio: 24,
    aptaParaPaqueteria: false,
  },
  caja4: {
    nombre: 'Caja 4',
    largoCm: 42,
    anchoCm: 33,
    altoCm: 27,
    pesoKg: 7,
    precioVenta: 644.62,
    horasCadenaFrio: 48,
    aptaParaPaqueteria: true,
  },
  caja6: {
    nombre: 'Caja 6',
    largoCm: 45,
    anchoCm: 34,
    altoCm: 32,
    pesoKg: 16,
    precioVenta: 753.85,
    horasCadenaFrio: 82.9,
    aptaParaPaqueteria: true,
  },
};

/**
 * Divisor del peso volumétrico. 5000 es el que publica Skydropx como fórmula
 * por omisión, pero cada servicio devuelve el suyo en el campo
 * `volumetric_weight_formula` de la cotización: cuando se integre la API hay
 * que usar el que venga en la respuesta, no éste.
 */
export const DIVISOR_VOLUMETRICO = 5000;

export function pesoVolumetrico(
  largoCm: number,
  anchoCm: number,
  altoCm: number,
  divisor = DIVISOR_VOLUMETRICO,
): number {
  return (largoCm * anchoCm * altoCm) / divisor;
}

/** Lo que realmente cobra la paquetería: el mayor de los dos pesos. */
export function pesoFacturable(caja: CajaCalificada, divisor = DIVISOR_VOLUMETRICO): number {
  return Math.max(
    caja.pesoKg,
    pesoVolumetrico(caja.largoCm, caja.anchoCm, caja.altoCm, divisor),
  );
}

// Peso facturable con el divisor 5000, para referencia rápida:
//   Caja 3 ->  4.20 kg (manda el volumen)
//   Caja 4 ->  7.48 kg (manda el volumen)
//   Caja 6 -> 16.00 kg (manda el peso real)
// El brinco de Caja 4 a Caja 6 más que duplica el flete. Ese salto, y no el
// producto, es lo que mueve el costo del envío.

// ---------------------------------------------------------------------------
// Capacidad de vacunas por caja.
//
// Leucotec resolvio la contradiccion el 1 de diciembre de 2026: la lamina
// oficial de Cajas Calificadas ya trae estos numeros, que son los que mando
// Beatriz Robles. La version anterior de la lamina (con Varivax, y la Caja 4
// de Gardasil empezando en 3) queda descartada.
//
// Los rangos se encinan a proposito: 2 Gardasil caben en Caja 3 y tambien en
// Caja 4. La regla es escoger la caja mas chica que alcance, y si el envio va
// por paqueteria se brinca la Caja 3 sin que quede ningun hueco de cobertura.
//
// PENDIENTE: que pasa cuando el pedido rebasa el maximo de la Caja 6. Se
// asume que se parte en varias cajas, pero Leucotec no lo ha confirmado.
// ---------------------------------------------------------------------------

export interface CapacidadCaja {
  /** Maximo de piezas que caben. `null` cuando la caja no aplica. */
  caja3: number | null;
  caja4: number | null;
  caja6: number | null;
}

/**
 * Maximo de piezas por caja. El minimo siempre es 1 donde la caja aplica,
 * por eso solo se guarda el maximo.
 */
export const CAPACIDAD_POR_VACUNA: Record<string, CapacidadCaja> = {
  'Comirnaty 4-11 anios': { caja3: null, caja4: 8, caja6: 12 },
  'Comirnaty adulto': { caja3: null, caja4: 8, caja6: 12 },
  Fluzactal: { caja3: 10, caja4: 60, caja6: 100 },
  Vaxigrip: { caja3: 10, caja4: 80, caja6: 180 },
  Shingrix: { caja3: 8, caja4: 40, caja6: 90 },
  'Gardasil 9': { caja3: 2, caja4: 30, caja6: 75 },
  'Prevenar 20': { caja3: 4, caja4: 30, caja6: 64 },
};

/**
 * Elige la caja mas chica que alcance para la cantidad pedida.
 *
 * `porPaqueteria` descarta la Caja 3: sostiene la cadena de frio unas 24 a 30
 * horas y si la paqueteria se retrasa el biologico se pierde. Regla de
 * Leucotec del 1 de diciembre de 2026.
 *
 * Devuelve `null` cuando la cantidad rebasa la Caja 6; ese caso necesita
 * partirse en varias cajas y la regla todavia no esta confirmada.
 */
export function cajaParaPedido(
  vacuna: string,
  piezas: number,
  porPaqueteria: boolean,
): CajaCalificada | null {
  const cap = CAPACIDAD_POR_VACUNA[vacuna];
  if (!cap || piezas < 1) return null;
  if (!porPaqueteria && cap.caja3 !== null && piezas <= cap.caja3) return CAJAS_CALIFICADAS.caja3;
  if (cap.caja4 !== null && piezas <= cap.caja4) return CAJAS_CALIFICADAS.caja4;
  if (cap.caja6 !== null && piezas <= cap.caja6) return CAJAS_CALIFICADAS.caja6;
  return null;
}

/**
 * Filtra los servicios de paqueteria que NO alcanzan a entregar dentro de la
 * ventana de cadena de frio de la caja.
 *
 * Esto no es un lujo. En la prueba real del 1 de diciembre de 2026, el
 * servicio mas barato a Merida para una Caja 4 costaba $200 y tardaba de 2 a
 * 3 dias, contra 48 horas de autonomia de la caja. El vendedor que escoge por
 * precio manda el biologico a la basura.
 *
 * `diasMaximos` es el extremo alto del estimado de la paqueteria: de "1-4
 * dias" se toma 4, nunca 1.
 */
export function entregaDentroDeCadenaFria(
  caja: CajaCalificada,
  diasMaximos: number,
): boolean {
  return diasMaximos * 24 <= caja.horasCadenaFrio;
}

export interface RangoEmpaque {
  /** Cantidad mínima de unidades que cubre este empaque. */
  desde: number;
  /** Cantidad máxima. `null` cuando Leucotec lo dejó abierto. */
  hasta: number | null;
  pesoKg: number;
  largoCm: number;
  anchoCm: number;
  altoCm: number;
}

/**
 * Cajas de cartón para producto que no requiere red fría, por rango de
 * unidades. Son envíos foráneos.
 *
 * OJO, estas tablas vienen con erratas de origen y hay que corregirlas con
 * Leucotec antes de programar el cálculo:
 *
 *  - transferon: no hay empaque para 201 a 209 unidades, y el peso BAJA de
 *    21 kg a 11 kg al pasar de 756 unidades, lo cual es imposible. El 756
 *    además aparece en dos renglones.
 *  - colagenart: "14 a 22" y "16 o más" se enciman y asignan cajas distintas
 *    a la misma cantidad.
 *  - beautyMaskAh y polivaccIpi: no dicen qué hacer arriba de su último rango.
 */
export const EMPAQUES_PRODUCTO: Record<string, RangoEmpaque[]> = {
  transferon: [
    { desde: 1, hasta: 28, pesoKg: 1, largoCm: 22, anchoCm: 15, altoCm: 15 },
    { desde: 29, hasta: 60, pesoKg: 5, largoCm: 35, anchoCm: 25, altoCm: 24 },
    { desde: 61, hasta: 200, pesoKg: 8, largoCm: 42, anchoCm: 33, altoCm: 27 },
    { desde: 210, hasta: 300, pesoKg: 11, largoCm: 52, anchoCm: 36, altoCm: 27 },
    { desde: 301, hasta: 756, pesoKg: 21, largoCm: 54, anchoCm: 46, altoCm: 42 },
    { desde: 756, hasta: 1000, pesoKg: 11, largoCm: 61, anchoCm: 38, altoCm: 23 },
  ],
  polivaccIpi: [
    { desde: 1, hasta: 10, pesoKg: 5, largoCm: 35, anchoCm: 25, altoCm: 24 },
    { desde: 11, hasta: 20, pesoKg: 8, largoCm: 42, anchoCm: 33, altoCm: 27 },
    { desde: 21, hasta: 32, pesoKg: 8, largoCm: 42, anchoCm: 33, altoCm: 27 },
    { desde: 33, hasta: 49, pesoKg: 11, largoCm: 52, anchoCm: 36, altoCm: 27 },
    { desde: 50, hasta: 70, pesoKg: 11, largoCm: 52, anchoCm: 36, altoCm: 27 },
    { desde: 71, hasta: 98, pesoKg: 11, largoCm: 52, anchoCm: 36, altoCm: 27 },
  ],
  colagenart: [
    { desde: 1, hasta: 2, pesoKg: 1, largoCm: 22, anchoCm: 15, altoCm: 15 },
    { desde: 3, hasta: 7, pesoKg: 5, largoCm: 35, anchoCm: 25, altoCm: 24 },
    { desde: 8, hasta: 13, pesoKg: 8, largoCm: 42, anchoCm: 33, altoCm: 27 },
    { desde: 14, hasta: 22, pesoKg: 11, largoCm: 52, anchoCm: 36, altoCm: 27 },
    { desde: 16, hasta: null, pesoKg: 10, largoCm: 42, anchoCm: 32, altoCm: 34 },
  ],
  beautyMaskAh: [
    { desde: 1, hasta: 25, pesoKg: 2, largoCm: 26, anchoCm: 26, altoCm: 12 },
    { desde: 26, hasta: 36, pesoKg: 3, largoCm: 45, anchoCm: 35, altoCm: 11 },
  ],
};

// ---------------------------------------------------------------------------
// Puente entre el catalogo comercial y la tabla de capacidades.
//
// El vendedor cotiza con nombre de marca ("Gardasil 9", "Comirnaty XBB
// adulto") y la tabla de capacidades de Leucotec usa nombres mas cortos. Este
// puente los une.
//
// Lo que no esta en la tabla devuelve null a proposito, no una caja por
// omision. Leucotec documento la capacidad de siete vacunas; para las demas
// nadie sabe cuantas caben, y adivinarlo seria mandar biologico en una caja
// que no le queda. En esos casos el vendedor elige la caja a mano.
// ---------------------------------------------------------------------------

const ALIAS_VACUNA: [RegExp, string][] = [
  [/comirnaty.*(pediátric|pediatric|4\s*-\s*11|niñ)/i, 'Comirnaty 4-11 anios'],
  [/comirnaty/i, 'Comirnaty adulto'],
  [/fluzactal/i, 'Fluzactal'],
  [/vaxigrip/i, 'Vaxigrip'],
  [/shingrix/i, 'Shingrix'],
  [/gardasil/i, 'Gardasil 9'],
  [/prevenar/i, 'Prevenar 20'],
];

/**
 * Traduce el nombre comercial al de la tabla de capacidades. null cuando esa
 * vacuna no tiene capacidad documentada.
 */
export function vacunaDeCatalogo(nombreComercial: string): string | null {
  const nombre = (nombreComercial || '').trim();
  if (!nombre) return null;
  for (const [patron, clave] of ALIAS_VACUNA) {
    if (patron.test(nombre)) return clave;
  }
  return null;
}

/** Como `cajaParaPedido`, pero partiendo del nombre comercial del catalogo. */
export function cajaParaProducto(
  nombreComercial: string,
  piezas: number,
  porPaqueteria: boolean,
): CajaCalificada | null {
  const vacuna = vacunaDeCatalogo(nombreComercial);
  return vacuna ? cajaParaPedido(vacuna, piezas, porPaqueteria) : null;
}
