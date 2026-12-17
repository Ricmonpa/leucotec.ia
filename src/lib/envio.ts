// ---------------------------------------------------------------------------
// Estado del envío en la cotización de venta sin servicio.
//
// El sistema propone y el vendedor decide. El monto capturado a mano siempre
// gana sobre el automático: la paquetería devuelve su tarifa de mostrador,
// pero Leucotec manda sus foráneos por un operador logístico que les cobra
// otro precio, y hay envíos que el automático no puede cotizar —carga
// consolidada, tarima— además de los días en que la paquetería no responde.
// Sin esa celda, el día que falle el automático nadie podría cotizar.
// ---------------------------------------------------------------------------

import { fleteLocal } from './fleteLocal';
import type { OpcionFlete } from './fleteEnvia';

export interface DestinoForaneo {
  postalCode: string;
  state: string;
  city: string;
  district: string;
}

/**
 * Cómo sale el envío.
 *
 * `local` y `localSinContenedor` son el mismo transporte propio y cobran los
 * mismos kilómetros; lo único que cambia es que en el segundo no se vende
 * caja. Eso pasa cuando Leucotec entrega en mano dentro de la ciudad: lleva
 * su propia hielera y se la trae de regreso, así que cobrarle al cliente una
 * caja calificada sería cobrarle algo que no se lleva.
 *
 * No existe un foráneo sin contenedor a propósito. En paquetería el biológico
 * viaja solo, sin nadie que lo vigile, y la caja calificada es lo único que
 * sostiene la cadena de frío. Permitirlo sería dejar que un vendedor mande
 * vacuna a echarse a perder para ahorrarse el renglón.
 *
 * Pedido por el equipo de Leucotec el 17 de diciembre de 2026: "Agregar sin
 * contenedor para los casos de entregas locales, en las que BISERMA realiza
 * la entrega de forma directa".
 */
export type ModoEnvio = 'local' | 'localSinContenedor' | 'foraneo';

export const MODOS_ENVIO: ModoEnvio[] = ['local', 'localSinContenedor', 'foraneo'];

/** Los dos modos que van con transporte propio y se cobran por kilómetro. */
export const esLocal = (modo: ModoEnvio): boolean => modo !== 'foraneo';

/** Si en este modo se le vende una caja calificada al cliente. */
export const llevaContenedor = (modo: ModoEnvio): boolean => modo !== 'localSinContenedor';

export interface Envio {
  /** Dentro del radio de 20 km va con transporte propio; más lejos, paquetería. */
  modo: ModoEnvio;
  /** Los captura el vendedor. null mientras no lo haya hecho. */
  kilometros: number | null;
  destino: DestinoForaneo;
  /** Monto escrito por el vendedor. Si existe, manda sobre el automático. */
  montoCapturado: number | null;
  /**
   * Tarifa que sugirió la paquetería en el último envío foráneo consultado.
   *
   * Sólo aplica al foráneo. El local no se guarda aquí porque se calcula solo
   * a partir de los kilómetros, y un monto guardado podría quedar peleado con
   * ellos. Esto se escribe cuando la consulta responde, que es un evento, no
   * un efecto de cada render.
   */
  tarifaSugerida: number | null;
  /** Paquetería y servicio de esa tarifa. Sale impreso en la cotización. */
  servicioSugerido: string | null;
  /** Hora en que se consultó el flete. Sale impresa en las condiciones. */
  leyendaVigencia: string | null;
  /** Caja elegida a mano cuando el producto no tiene capacidad documentada. */
  cajaManual: 'caja3' | 'caja4' | 'caja6' | null;
}

/**
 * Domicilio del almacen desde donde sale la mercancia. Es el origen de todo
 * envio foraneo y no cambia de cotizacion en cotizacion.
 *
 * El codigo postal lo dio Leucotec el 2 de diciembre de 2026. Lo demas se
 * deduce del propio codigo: los 03xxx son la alcaldia Benito Juarez de la
 * Ciudad de Mexico.
 *
 * Se comprobo contra la paqueteria que la tarifa depende UNICAMENTE del
 * codigo postal: con la colonia y la ciudad inventadas devolvio exactamente
 * los mismos precios. Los demas campos tienen que ir llenos porque la API los
 * exige, pero no mueven el resultado.
 */
export const ORIGEN_ALMACEN: DestinoForaneo = {
  postalCode: '03230',
  state: 'CMX',
  city: 'Benito Juarez',
  district: 'Benito Juarez',
};

export const origenConfigurado = (): boolean => ORIGEN_ALMACEN.postalCode.trim().length > 0;

export const envioNuevo = (): Envio => ({
  modo: 'local',
  kilometros: null,
  destino: { postalCode: '', state: '', city: '', district: '' },
  montoCapturado: null,
  tarifaSugerida: null,
  servicioSugerido: null,
  leyendaVigencia: null,
  cajaManual: null,
});

/**
 * Lo que se le cobra de flete al cliente.
 *
 * Lo capturado a mano siempre manda. Si no hay captura, el local sale de los
 * kilómetros y el foráneo de la tarifa que sugirió la paquetería. Es una
 * función pura: el mismo envío da siempre el mismo monto, y nadie tiene que
 * acordarse de recalcularlo.
 */
export function montoFlete(envio: Envio): number | null {
  if (typeof envio.montoCapturado === 'number') return envio.montoCapturado;
  if (esLocal(envio.modo)) {
    const local = fleteLocal(envio.kilometros);
    return local.aplica ? local.monto : null;
  }
  return typeof envio.tarifaSugerida === 'number' ? envio.tarifaSugerida : null;
}

/**
 * Completa un envío leído del almacenamiento del navegador.
 *
 * El vendedor trae guardado el borrador de ayer, con la forma que tenía la
 * versión anterior del cotizador. Sin esto, un campo que antes no existía
 * llega como `undefined` y revienta la pantalla a media visita.
 */
export function envioSaneado(guardado: Partial<Envio> | undefined): Envio {
  const base = envioNuevo();
  if (!guardado) return base;
  return {
    ...base,
    ...guardado,
    destino: { ...base.destino, ...(guardado.destino ?? {}) },
    // Un borrador viejo puede traer un modo que ya no existe, o cualquier cosa
    // si alguien editó el almacenamiento del navegador a mano.
    modo: MODOS_ENVIO.includes(guardado.modo as ModoEnvio)
      ? (guardado.modo as ModoEnvio)
      : base.modo,
    kilometros: typeof guardado.kilometros === 'number' ? guardado.kilometros : null,
    montoCapturado: typeof guardado.montoCapturado === 'number' ? guardado.montoCapturado : null,
    tarifaSugerida: typeof guardado.tarifaSugerida === 'number' ? guardado.tarifaSugerida : null,
    servicioSugerido:
      typeof guardado.servicioSugerido === 'string' ? guardado.servicioSugerido : null,
    leyendaVigencia: typeof guardado.leyendaVigencia === 'string' ? guardado.leyendaVigencia : null,
  };
}

/** Lo que devuelve /api/flete. */
export interface RespuestaFlete {
  consultadoEnTexto: string;
  leyendaVigencia: string;
  caja: {
    nombre: string;
    precioVenta: number;
    horasCadenaFrio: number;
    pesoKg: number;
    medidasCm: number[];
  };
  sugerida: OpcionFlete | null;
  viables: OpcionFlete[];
  descartadas: { opcion: OpcionFlete; motivo: string }[];
  sinRespuesta: { paqueteria: string; motivo: string }[];
}

export interface FalloFlete {
  error: string;
}

export function esFallo(r: RespuestaFlete | FalloFlete): r is FalloFlete {
  return 'error' in r;
}

/**
 * Rellena lo que la paquetería exige pero no usa.
 *
 * Está comprobado que la tarifa sale del código postal y de nada más. Estado,
 * ciudad y colonia tienen que llegar con algo o la API responde 400, así que
 * si el vendedor sólo capturó el código postal se completan aquí. Pedirle que
 * teclee tres campos que no cambian el precio sería hacerle perder el tiempo.
 */
function completaDomicilio(d: DestinoForaneo): DestinoForaneo {
  const oSinVacios = (v: string, porOmision: string) => (v.trim() ? v.trim() : porOmision);
  return {
    postalCode: d.postalCode.trim(),
    state: oSinVacios(d.state, 'MX'),
    city: oSinVacios(d.city, 'Ciudad'),
    district: oSinVacios(d.district, 'Centro'),
  };
}

/**
 * Pide las tarifas al servidor. Nunca lanza: si no hay red o la paquetería no
 * responde, el vendedor sigue cotizando con la celda manual.
 */
export async function consultarFlete(cuerpo: {
  origen: DestinoForaneo;
  destino: DestinoForaneo;
  vacuna: string;
  piezas: number;
  porPaqueteria: boolean;
  caja?: 'caja3' | 'caja4' | 'caja6';
}): Promise<RespuestaFlete | FalloFlete> {
  try {
    const r = await fetch('/api/flete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...cuerpo,
        origen: completaDomicilio(cuerpo.origen),
        destino: completaDomicilio(cuerpo.destino),
      }),
    });
    const d = (await r.json()) as RespuestaFlete & { error?: string };
    if (!r.ok || d.error) {
      return { error: d.error || 'No se pudo consultar a las paqueterías.' };
    }
    return d;
  } catch {
    return {
      error:
        'No se pudo consultar a las paqueterías. Captura el monto del envío a mano ' +
        'para seguir con la cotización.',
    };
  }
}
