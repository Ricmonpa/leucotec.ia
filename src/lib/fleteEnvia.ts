// ---------------------------------------------------------------------------
// Interpretacion de las tarifas que devuelve la paqueteria.
//
// Aqui no se habla con la red. Este modulo recibe la respuesta ya descargada
// y decide que se le puede ofrecer al vendedor y que no. Se separo asi para
// poder probarlo contra respuestas reales guardadas, sin depender de que la
// paqueteria este disponible ni de que haya token.
//
// La regla que manda todo: un servicio que tarda mas de lo que aguanta la
// caja no se ofrece, por barato que sea. El 1 de diciembre de 2026, el
// servicio mas barato a Merida para una Caja 4 costaba $200 y tardaba de 2 a
// 3 dias, contra 48 horas de autonomia. Es el numero chico y es el que echa
// a perder el biologico.
// ---------------------------------------------------------------------------

import type { CajaCalificada } from './empaquesEnvio';

/** Lo que nos interesa de cada tarifa. La respuesta real trae muchos campos mas. */
export interface TarifaCruda {
  carrier?: string;
  carrierDescription?: string;
  service?: string;
  serviceId?: number;
  serviceDescription?: string;
  /** 0 = recoleccion a domicilio. 1 = hay que llevar el paquete a sucursal. */
  dropOff?: number;
  dropOffDescription?: string;
  /** Texto libre: "1-4 días", "Día siguiente", "6-8 días". */
  deliveryEstimate?: string;
  deliveryDate?: {
    dateDifference?: number;
    /** "day", "days" o "hrs". */
    timeUnit?: string;
  };
  totalPrice?: number;
  currency?: string;
  packageDetails?: {
    totalWeight?: number;
    details?: { appliedWeightType?: string }[];
  };
}

export interface OpcionFlete {
  paqueteria: string;
  servicio: string;
  servicioId?: number;
  precio: number;
  moneda: string;
  /** Peor caso en horas. Es lo que se compara contra la cadena de frio. */
  horasEstimadas: number;
  textoEntrega: string;
  /** false cuando Leucotec tiene que llevar la caja a una sucursal. */
  recoleccionADomicilio: boolean;
  /** "volumetric" cuando cobraron por volumen y no por peso real. */
  pesoAplicado?: string;
}

export interface OpcionDescartada {
  opcion: OpcionFlete;
  motivo: string;
}

export interface EvaluacionFlete {
  caja: CajaCalificada;
  viables: OpcionFlete[];
  descartadas: OpcionDescartada[];
}

/**
 * Horas del peor caso.
 *
 * Hay dos fuentes y no coinciden: el texto dice "1-4 días" y el campo
 * numerico dice 2. El numerico es la fecha prometida, o sea el mejor caso.
 * Para cadena de frio se toma siempre el mayor de los dos, porque el dia que
 * la paqueteria se tarde lo maximo que advirtio, la caja tiene que aguantar.
 */
export function horasEstimadas(t: TarifaCruda): number {
  const porTexto = (t.deliveryEstimate ?? '').match(/\d+/g);
  const horasTexto = porTexto ? Math.max(...porTexto.map(Number)) * 24 : 0;

  const dif = t.deliveryDate?.dateDifference ?? 0;
  const unidad = (t.deliveryDate?.timeUnit ?? 'days').toLowerCase();
  const horasFecha = unidad.startsWith('hr') ? dif : dif * 24;

  return Math.max(horasTexto, horasFecha);
}

export function normalizaTarifa(t: TarifaCruda): OpcionFlete {
  return {
    paqueteria: t.carrierDescription || t.carrier || 'sin nombre',
    servicio: t.serviceDescription || t.service || 'sin nombre',
    servicioId: t.serviceId,
    precio: t.totalPrice ?? 0,
    moneda: t.currency || 'MXN',
    horasEstimadas: horasEstimadas(t),
    textoEntrega: t.deliveryEstimate || '',
    recoleccionADomicilio: (t.dropOff ?? 0) === 0,
    pesoAplicado: t.packageDetails?.details?.[0]?.appliedWeightType,
  };
}

/**
 * Parte las tarifas en las que se pueden ofrecer y las que no, con el motivo
 * del descarte. Las descartadas no se tiran: el vendedor necesita ver que
 * existia una mas barata y por que no se la dimos, o va a creer que la
 * herramienta le esconde opciones.
 */
export function evaluaOpciones(
  tarifas: TarifaCruda[],
  caja: CajaCalificada,
): EvaluacionFlete {
  const viables: OpcionFlete[] = [];
  const descartadas: OpcionDescartada[] = [];

  for (const t of tarifas) {
    const opcion = normalizaTarifa(t);
    if (opcion.precio <= 0) {
      descartadas.push({ opcion, motivo: 'La paqueteria no devolvio precio.' });
      continue;
    }
    if (opcion.horasEstimadas > caja.horasCadenaFrio) {
      const dias = (opcion.horasEstimadas / 24).toFixed(0);
      descartadas.push({
        opcion,
        motivo:
          `Tarda hasta ${dias} dias y la ${caja.nombre} sostiene la cadena de ` +
          `frio ${caja.horasCadenaFrio} horas. El biologico llegaria fuera de rango.`,
      });
      continue;
    }
    viables.push(opcion);
  }

  viables.sort((a, b) => a.precio - b.precio);
  descartadas.sort((a, b) => a.opcion.precio - b.opcion.precio);
  return { caja, viables, descartadas };
}

/**
 * La opcion que se le sugiere al vendedor: la mas barata que si llega a
 * tiempo. Devuelve null cuando ninguna paqueteria alcanza, que es una
 * respuesta legitima y significa que ese envio no se puede mandar asi.
 */
export function mejorOpcion(evaluacion: EvaluacionFlete): OpcionFlete | null {
  return evaluacion.viables[0] ?? null;
}
