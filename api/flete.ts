// ---------------------------------------------------------------------------
// Consulta de flete. Corre en el servidor, nunca en el navegador.
//
// Esta funcion existe por una sola razon de seguridad: el token de la
// paqueteria no puede viajar al navegador. Si la consulta se hiciera desde
// React, el token quedaria dentro del paquete que descarga cualquier visitante
// y con el se pueden generar guias a nombre de Grupo Leucotec. Por eso el
// token vive aqui, en una variable de entorno del servidor, y el navegador
// solo recibe precios ya filtrados.
//
// Lo que decide que se ofrece y que no vive en src/lib/fleteEnvia.ts, que se
// prueba sin red. Aqui solo se habla con la paqueteria.
//
// Los imports llevan extension .js a proposito, aunque los archivos sean .ts.
// El proyecto es de modulos ES y ahi Node exige la extension: sin ella no
// encuentra el archivo y la funcion muere al arrancar, con un
// FUNCTION_INVOCATION_FAILED que no dice cual era el archivo.
// ---------------------------------------------------------------------------

/**
 * Variables de entorno. Se declara aqui porque Vercel compila cada funcion
 * con su propia configuracion y no toma la del proyecto: sin esto, cada
 * despliegue se queja de que no conoce `process`.
 */
declare const process: { env: Record<string, string | undefined> };

import { CAJAS_CALIFICADAS, cajaParaPedido } from '../src/lib/empaquesEnvio.js';
import { evaluaOpciones, leyendaVigencia, mejorOpcion, momentoDeConsulta } from '../src/lib/fleteEnvia.js';
import type { TarifaCruda } from '../src/lib/fleteEnvia.js';

/** Las tres que usa Leucotec, mas Paquetexpress, que en la prueba salio mas barata. */
const PAQUETERIAS = ['dhl', 'estafeta', 'fedex', 'paquetexpress'];

interface Domicilio {
  postalCode: string;
  state: string;
  city: string;
  district: string;
  street?: string;
  number?: string;
}

interface Peticion {
  origen: Domicilio;
  destino: Domicilio;
  vacuna: string;
  piezas: number;
  /** true cuando va por paqueteria: descarta la Caja 3. */
  porPaqueteria: boolean;
  /** Para forzar una caja en vez de dejar que se elija sola. */
  caja?: 'caja3' | 'caja4' | 'caja6';
  paqueterias?: string[];
}

/**
 * Lo que la funcion contesta. Se devuelve como dato y no como respuesta ya
 * armada para poder probar la logica sin levantar un servidor.
 */
interface Respuesta {
  codigo: number;
  datos: unknown;
}

const error = (mensaje: string, codigo = 400): Respuesta => ({
  codigo,
  datos: { error: mensaje },
});

function domicilioValido(d: unknown): d is Domicilio {
  if (!d || typeof d !== 'object') return false;
  const c = d as Record<string, unknown>;
  return ['postalCode', 'state', 'city', 'district'].every(
    (k) => typeof c[k] === 'string' && (c[k] as string).trim().length > 0,
  );
}

/**
 * Peticion y respuesta tal como las entrega Vercel en el runtime de Node.
 *
 * Se usa la firma clasica a proposito. La firma moderna, con Request y
 * Response del estandar web, fallo en produccion con
 * FUNCTION_INVOCATION_FAILED: la funcion ni siquiera arrancaba. Esta otra es
 * la que el runtime acepta siempre.
 */
interface PeticionNode {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface RespuestaNode {
  statusCode: number;
  setHeader(nombre: string, valor: string): void;
  end(cuerpo: string): void;
}

const encabezado = (p: PeticionNode, nombre: string): string => {
  const v = p.headers[nombre] ?? p.headers[nombre.toLowerCase()];
  return Array.isArray(v) ? (v[0] ?? '') : (v ?? '');
};

/** Toda la logica, sin saber de servidores. */
export async function cotizarFlete(peticion: PeticionNode): Promise<Respuesta> {
  if ((peticion.method || '').toUpperCase() !== 'POST') return error('Usa POST.', 405);

  // La hoja de calculo consulta desde el servidor de Google y puede guardar
  // una clave; el navegador no, porque cualquier cosa que lleve el navegador
  // esta a la vista de quien abra el inspector. Por eso la clave se exige solo
  // cuando NO viene de la pagina de Leucotec. Consultar tarifas no genera
  // guias ni mueve saldo, asi que el riesgo es que alguien copie precios.
  const clave = process.env.CLAVE_FLETE;
  if (clave) {
    const origen = encabezado(peticion, 'origin');
    const nuestra =
      origen.endsWith('leucotec.ia.potenttial.site') || origen.startsWith('http://localhost');
    if (!nuestra && encabezado(peticion, 'x-clave-flete') !== clave) {
      return error('Esta consulta necesita autorizacion.', 401);
    }
  }

  const token = process.env.ENVIA_TOKEN;
  const base = process.env.ENVIA_BASE_URL || 'https://api.envia.com';
  if (!token) return error('Falta configurar el token de la paquetería.', 500);

  let cuerpo: Peticion;
  try {
    cuerpo =
      typeof peticion.body === 'string'
        ? (JSON.parse(peticion.body) as Peticion)
        : (peticion.body as Peticion);
    if (!cuerpo || typeof cuerpo !== 'object') throw new Error('vacío');
  } catch {
    return error('El cuerpo de la petición no es JSON válido.');
  }

  if (!domicilioValido(cuerpo.origen) || !domicilioValido(cuerpo.destino)) {
    return error('Origen y destino necesitan código postal, estado, ciudad y colonia.');
  }
  if (!Number.isInteger(cuerpo.piezas) || cuerpo.piezas < 1) {
    return error('Las piezas deben ser un entero mayor que cero.');
  }

  const caja = cuerpo.caja
    ? CAJAS_CALIFICADAS[cuerpo.caja]
    : cajaParaPedido(cuerpo.vacuna, cuerpo.piezas, cuerpo.porPaqueteria);

  if (!caja) {
    return error(
      `No hay una sola caja que alcance para ${cuerpo.piezas} piezas de ${cuerpo.vacuna}. ` +
        'Ese pedido tiene que partirse en varias cajas y esa regla todavía no está definida.',
      422,
    );
  }
  if (cuerpo.porPaqueteria && !caja.aptaParaPaqueteria) {
    return error(
      `La ${caja.nombre} no se puede mandar por paquetería: sólo sostiene la cadena de frío ` +
        `${caja.horasCadenaFrio} horas.`,
      422,
    );
  }

  const paqueteria = (c: string) => ({
    origin: { country: 'MX', name: 'Origen', ...cuerpo.origen },
    destination: { country: 'MX', name: 'Destino', ...cuerpo.destino },
    packages: [
      {
        content: caja.nombre,
        amount: 1,
        type: 'box',
        weight: caja.pesoKg,
        weightUnit: 'KG',
        lengthUnit: 'CM',
        insurance: 0,
        declaredValue: 0,
        dimensions: { length: caja.largoCm, width: caja.anchoCm, height: caja.altoCm },
      },
    ],
    shipment: { carrier: c },
    settings: { currency: 'MXN' },
  });

  const consultadas = cuerpo.paqueterias?.length ? cuerpo.paqueterias : PAQUETERIAS;

  const respuestas = await Promise.allSettled(
    consultadas.map(async (c) => {
      const r = await fetch(`${base}/ship/rate/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(paqueteria(c)),
      });
      const cuerpoRespuesta = (await r.json()) as {
        data?: TarifaCruda[];
        error?: { message?: string };
      };
      return { paqueteria: c, ...cuerpoRespuesta };
    }),
  );

  const tarifas: TarifaCruda[] = [];
  const sinRespuesta: { paqueteria: string; motivo: string }[] = [];

  respuestas.forEach((r, i) => {
    const nombre = consultadas[i];
    if (r.status === 'rejected') {
      // No se filtra el detalle del fallo: puede traer encabezados con el token.
      sinRespuesta.push({ paqueteria: nombre, motivo: 'No se pudo consultar.' });
      return;
    }
    if (r.value.data?.length) {
      tarifas.push(...r.value.data);
      return;
    }
    sinRespuesta.push({
      paqueteria: nombre,
      motivo: r.value.error?.message || 'No devolvió tarifas para este envío.',
    });
  });

  const evaluacion = evaluaOpciones(tarifas, caja);
  const ahora = new Date();

  return {
    codigo: 200,
    datos: {
      // El flete tiene hora. La pantalla no puede imprimir una cotizacion sin
      // decir cuando se calculo, ni reusar un monto viejo al enviarla.
      consultadoEn: ahora.toISOString(),
      consultadoEnTexto: momentoDeConsulta(ahora),
      leyendaVigencia: leyendaVigencia(ahora),
      caja: {
        nombre: caja.nombre,
        precioVenta: caja.precioVenta,
        horasCadenaFrio: caja.horasCadenaFrio,
        pesoKg: caja.pesoKg,
        medidasCm: [caja.largoCm, caja.anchoCm, caja.altoCm],
      },
      sugerida: mejorOpcion(evaluacion),
      viables: evaluacion.viables,
      descartadas: evaluacion.descartadas,
      sinRespuesta,
    },
  };
}

export default async function handler(
  peticion: PeticionNode,
  respuesta: RespuestaNode,
): Promise<void> {
  const r = await cotizarFlete(peticion);
  respuesta.statusCode = r.codigo;
  respuesta.setHeader('Content-Type', 'application/json');
  respuesta.end(JSON.stringify(r.datos));
}
