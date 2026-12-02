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

export interface Envio {
  /** Dentro del radio de 20 km va con transporte propio; más lejos, paquetería. */
  modo: 'local' | 'foraneo';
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
  /** Caja elegida a mano cuando el producto no tiene capacidad documentada. */
  cajaManual: 'caja3' | 'caja4' | 'caja6' | null;
}

/**
 * Domicilio del almacen desde donde sale la mercancia. Es el origen de todo
 * envio foraneo y no cambia de cotizacion en cotizacion.
 *
 * PENDIENTE: Leucotec no lo ha dado. Mientras este vacio, la consulta
 * automatica no puede correr y el vendedor cotiza con la celda manual. Se
 * deja a la vista en vez de inventar una direccion, porque un codigo postal
 * de origen equivocado devuelve tarifas equivocadas sin avisar.
 */
export const ORIGEN_ALMACEN: DestinoForaneo = {
  postalCode: '',
  state: '',
  city: '',
  district: '',
};

export const origenConfigurado = (): boolean => ORIGEN_ALMACEN.postalCode.trim().length > 0;

export const envioNuevo = (): Envio => ({
  modo: 'local',
  kilometros: null,
  destino: { postalCode: '', state: '', city: '', district: '' },
  montoCapturado: null,
  tarifaSugerida: null,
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
  if (envio.modo === 'local') {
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
    kilometros: typeof guardado.kilometros === 'number' ? guardado.kilometros : null,
    montoCapturado: typeof guardado.montoCapturado === 'number' ? guardado.montoCapturado : null,
    tarifaSugerida: typeof guardado.tarifaSugerida === 'number' ? guardado.tarifaSugerida : null,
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
      body: JSON.stringify(cuerpo),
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
