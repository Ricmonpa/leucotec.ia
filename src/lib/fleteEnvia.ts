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

import type { CajaCalificada } from './empaquesEnvio.js';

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
  /**
   * Quien se mueve. Lo informa la paqueteria en `dropOff`:
   *   0 -> nadie, la paqueteria recoge y entrega a domicilio
   *   1 -> Leucotec lleva la caja a una sucursal
   *   2 -> el cliente va a recogerla a una sucursal
   */
  modalidad: 'puerta a puerta' | 'Leucotec lleva a sucursal' | 'el cliente recoge en sucursal';
  /** Atajo: true solo cuando nadie tiene que moverse. */
  puertaAPuerta: boolean;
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

const MODALIDADES = {
  0: 'puerta a puerta',
  1: 'Leucotec lleva a sucursal',
  2: 'el cliente recoge en sucursal',
} as const;

export function normalizaTarifa(t: TarifaCruda): OpcionFlete {
  const codigo = (t.dropOff ?? 0) as 0 | 1 | 2;
  const modalidad = MODALIDADES[codigo] ?? MODALIDADES[0];
  return {
    paqueteria: t.carrierDescription || t.carrier || 'sin nombre',
    servicio: t.serviceDescription || t.service || 'sin nombre',
    servicioId: t.serviceId,
    precio: t.totalPrice ?? 0,
    moneda: t.currency || 'MXN',
    horasEstimadas: horasEstimadas(t),
    textoEntrega: t.deliveryEstimate || '',
    modalidad,
    puertaAPuerta: codigo === 0,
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
  { permitirSucursal = false }: { permitirSucursal?: boolean } = {},
): EvaluacionFlete {
  const viables: OpcionFlete[] = [];
  const descartadas: OpcionDescartada[] = [];

  for (const t of tarifas) {
    const opcion = normalizaTarifa(t);
    if (opcion.precio <= 0) {
      descartadas.push({ opcion, motivo: 'La paquetería no devolvió precio.' });
      continue;
    }
    if (opcion.horasEstimadas > caja.horasCadenaFrio) {
      const dias = (opcion.horasEstimadas / 24).toFixed(0);
      descartadas.push({
        opcion,
        motivo:
          `Tarda hasta ${dias} días y la ${caja.nombre} sostiene la cadena de ` +
          `frío ${caja.horasCadenaFrio} horas. El biológico llegaría fuera de rango.`,
      });
      continue;
    }
    if (!permitirSucursal && !opcion.puertaAPuerta) {
      descartadas.push({
        opcion,
        motivo:
          opcion.modalidad === 'Leucotec lleva a sucursal'
            ? 'Obliga a llevar la caja a una sucursal. El reloj de la cadena de frío ' +
              'empieza al cerrar la caja, no al recogerla: el traslado y la espera en ' +
              `mostrador se comen horas de las ${caja.horasCadenaFrio} que aguanta la ` +
              `${caja.nombre}, y hay que mover a una persona de Leucotec.`
            : 'El cliente tendría que ir a recogerla a una sucursal, y la caja espera ' +
              'en el mostrador mientras la cadena de frío sigue corriendo.',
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
 * tiempo y que no obliga a nadie a moverse. Devuelve null cuando ninguna
 * paqueteria alcanza, que es una respuesta legitima y significa que ese envio
 * no se puede mandar asi.
 */
export function mejorOpcion(evaluacion: EvaluacionFlete): OpcionFlete | null {
  return evaluacion.viables[0] ?? null;
}

// ---------------------------------------------------------------------------
// Vigencia del flete.
//
// Las tarifas y los tiempos de entrega cambian durante el dia. El 1 de
// diciembre de 2026 se comprobo en vivo: por la maniana, Paquetexpress a
// Merida decia 1 a 2 dias y pasaba el filtro a $209; por la tarde, pasada la
// hora de corte, la misma consulta decia 3 dias y quedaba descartada por
// cadena de frio. No es que cambie el precio nada mas: cambia si el envio es
// seguro o no.
//
// Por eso toda cotizacion con flete sale con la hora en que se calculo, y por
// eso el flete se vuelve a consultar al enviar la cotizacion al cliente. Un
// numero calculado en la maniana y enviado en la tarde puede ser un envio que
// ya no llega a tiempo.
// ---------------------------------------------------------------------------

const ZONA_HORARIA = 'America/Mexico_City';

/**
 * Fecha y hora de la consulta, en hora del centro de Mexico.
 *
 * En formato de 24 horas a proposito: de este dato depende si un envio llega
 * dentro de la cadena de frio, y un "6:40" sin a.m. ni p.m. bien leido es un
 * error de doce horas.
 */
export function momentoDeConsulta(fecha: Date = new Date()): string {
  const f = new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: ZONA_HORARIA,
  }).format(fecha);
  return `${f} h`;
}

/**
 * Leyenda que acompania al flete en la cotizacion impresa. No es un adorno
 * legal: es lo que le avisa al cliente que ese monto tiene hora.
 */
export function leyendaVigencia(fecha: Date = new Date()): string {
  return (
    `Flete cotizado el ${momentoDeConsulta(fecha)}. Las tarifas y los tiempos de ` +
    'entrega de las paqueterías cambian durante el día según su hora de corte, ' +
    'por lo que el monto se vuelve a calcular al enviar esta cotización.'
  );
}
