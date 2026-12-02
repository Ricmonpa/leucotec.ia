// ---------------------------------------------------------------------------
// Flete local con transporte propio de Leucotec.
//
// Regla confirmada por Martin Cruz en el grupo N3_Leucotec el 1 de diciembre
// de 2026, a las 19:21: "25 por km, solo ida, y el radio es hasta los 20km" y
// "Despues de 20 es paqueteria".
//
// Los kilometros son de ida nada mas. El regreso de la unidad no se le cobra
// al cliente, asi que no se multiplica por dos.
//
// Los kilometros los captura el vendedor. Se decidio asi el 2 de diciembre de
// 2026: calcular la distancia sola desde el domicilio del cliente exige un
// servicio de mapas de paga, y se dejo fuera a proposito para que esta parte
// cupiera en el alcance contratado. Si algun dia estorba, el unico cambio es
// de donde sale el numero; todo lo que sigue aqui se queda igual.
// ---------------------------------------------------------------------------

/** Precio de venta por kilometro recorrido, sin IVA. */
export const TARIFA_LOCAL_POR_KM = 25;

/** Hasta aqui llega el transporte propio. Mas lejos es paqueteria. */
export const RADIO_LOCAL_KM = 20;

export type ResultadoFleteLocal =
  | { aplica: true; kilometros: number; monto: number }
  | { aplica: false; kilometros: number; motivo: string };

/**
 * Cobro del envio local. Devuelve `aplica: false` cuando el destino queda
 * fuera del radio, porque entonces no es cuestion de cobrar mas caro: ese
 * envio tiene que irse por paqueteria y calcularse de otra forma.
 */
export function fleteLocal(kilometros: number | null | undefined): ResultadoFleteLocal {
  // El vendedor todavia no los captura. No es un error suyo ni un cero: es un
  // dato que falta, y la cotizacion no puede cerrarse sin el.
  if (kilometros === null || kilometros === undefined) {
    return {
      aplica: false,
      kilometros: 0,
      motivo: 'Falta capturar los kilómetros al destino para calcular el envío local.',
    };
  }
  if (!Number.isFinite(kilometros) || kilometros < 0) {
    return { aplica: false, kilometros, motivo: 'Los kilómetros deben ser un número positivo.' };
  }
  if (kilometros > RADIO_LOCAL_KM) {
    return {
      aplica: false,
      kilometros,
      motivo:
        `El destino está a ${kilometros} km y el transporte propio llega hasta ` +
        `${RADIO_LOCAL_KM} km. Este envío va por paquetería.`,
    };
  }
  return { aplica: true, kilometros, monto: kilometros * TARIFA_LOCAL_POR_KM };
}

/**
 * Tope de lo que puede costar un envio local: el radio completo.
 *
 * Sirve para una comparacion que conviene tener a la vista. Un envio local al
 * limite del radio cuesta mas que varios foraneos: el 1 de diciembre de 2026,
 * mandar una Caja 4 a Merida por Estafeta Express costaba $395, y veinte
 * kilometros de transporte propio cuestan $500. La distancia y el precio no
 * van de la mano, y el vendedor lo va a notar antes que nosotros.
 */
export const TOPE_FLETE_LOCAL = RADIO_LOCAL_KM * TARIFA_LOCAL_POR_KM;
