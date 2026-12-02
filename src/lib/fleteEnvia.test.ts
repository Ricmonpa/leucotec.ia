import { describe, expect, it } from 'vitest';
import { CAJAS_CALIFICADAS } from './empaquesEnvio';
import {
  evaluaOpciones,
  horasEstimadas,
  leyendaVigencia,
  mejorOpcion,
  momentoDeConsulta,
  normalizaTarifa,
} from './fleteEnvia';
import { TARIFAS_CAJA4, TARIFAS_CAJA6 } from './__fixtures__/tarifasMerida';

describe('horas estimadas', () => {
  it('se queda con el peor caso cuando el texto y la fecha no coinciden', () => {
    // DHL Economy Select promete el dia 2 pero advierte "1-4 días".
    // Si creemos la fecha, dejamos pasar un envio que puede tardar el doble.
    const dhl = TARIFAS_CAJA4.find((t) => t.deliveryEstimate === '1-4 días')!;
    expect(dhl.deliveryDate?.dateDifference).toBe(2);
    expect(horasEstimadas(dhl)).toBe(96);
  });

  it('entiende las horas sueltas, sin redondearlas a un dia entero', () => {
    // El DHL de las 10:30 entrega en 23 horas, no en 24. Importa: en una caja
    // que aguanta 24, esa hora de diferencia es la que decide.
    const exprés = TARIFAS_CAJA4.find((t) => t.deliveryDate?.timeUnit === 'hrs')!;
    expect(horasEstimadas(exprés)).toBe(23);
  });

  it('resuelve "Día siguiente", que no trae numeros en el texto', () => {
    expect(
      horasEstimadas({
        deliveryEstimate: 'Día siguiente',
        deliveryDate: { dateDifference: 1, timeUnit: 'day' },
      }),
    ).toBe(24);
  });
});

describe('Caja 4 a Merida, 48 horas de autonomia', () => {
  const evaluacion = evaluaOpciones(TARIFAS_CAJA4, CAJAS_CALIFICADAS.caja4);

  it('descarta la tarifa mas barata de todas, que es la trampa', () => {
    const masBarata = [...TARIFAS_CAJA4].sort((a, b) => a.totalPrice! - b.totalPrice!)[0];
    expect(masBarata.totalPrice).toBe(200);
    expect(evaluacion.viables.some((o) => o.precio === 200)).toBe(false);
    expect(evaluacion.descartadas[0].opcion.precio).toBe(200);
    expect(evaluacion.descartadas[0].motivo).toContain('fuera de rango');
  });

  it('descarta el economico de 6 a 8 dias aunque sea de los baratos', () => {
    const fedexLento = evaluacion.descartadas.find((d) => d.opcion.precio === 232.05);
    expect(fedexLento).toBeDefined();
  });

  it('no deja pasar nada que exceda las 48 horas', () => {
    for (const o of evaluacion.viables) expect(o.horasEstimadas).toBeLessThanOrEqual(48);
  });

  it('sugiere la mas barata de las que si llegan', () => {
    const mejor = mejorOpcion(evaluacion)!;
    // Hay una Paquetexpress de $209, pero obliga a llevar la caja a sucursal.
    // La de $211 se llama exactamente igual y es puerta a puerta: dos pesos
    // mas por no mover a nadie.
    expect(mejor.precio).toBe(211);
    expect(mejor.puertaAPuerta).toBe(true);
    expect(mejor.paqueteria.toLowerCase()).toContain('paquetexpress');
  });
});

describe('Caja 6 a Merida, 82.9 horas de autonomia', () => {
  const evaluacion = evaluaOpciones(TARIFAS_CAJA6, CAJAS_CALIFICADAS.caja6);

  it('la caja mas grande habilita el terrestre lento que la Caja 4 rechazaba', () => {
    const terrestre = evaluacion.viables.find((o) => o.precio === 270);
    expect(terrestre).toBeDefined();
    expect(terrestre!.horasEstimadas).toBe(72);
  });

  it('sigue rechazando el economico de 6 a 8 dias', () => {
    expect(evaluacion.viables.some((o) => o.horasEstimadas > 82.9)).toBe(false);
  });
});

describe('avisos para el vendedor', () => {
  it('distingue quien se mueve en cada modalidad', () => {
    const puerta = TARIFAS_CAJA4.find((t) => t.dropOff === 0)!;
    const llevaLeucotec = TARIFAS_CAJA4.find((t) => t.dropOff === 1)!;
    const recogeCliente = TARIFAS_CAJA4.find((t) => t.dropOff === 2)!;
    expect(normalizaTarifa(puerta).modalidad).toBe('puerta a puerta');
    expect(normalizaTarifa(llevaLeucotec).modalidad).toBe('Leucotec lleva a sucursal');
    expect(normalizaTarifa(recogeCliente).modalidad).toBe('el cliente recoge en sucursal');
  });

  it('no sugiere nada que obligue a mover a alguien', () => {
    const evaluacion = evaluaOpciones(TARIFAS_CAJA4, CAJAS_CALIFICADAS.caja4);
    expect(evaluacion.viables.every((o) => o.puertaAPuerta)).toBe(true);
    // La de sucursal era la mas barata de las que llegaban a tiempo: $368
    // contra $395 puerta a puerta. Veintisiete pesos no pagan la gasolina, el
    // tiempo de una persona y las horas de cadena de frio que cuesta.
    const descartadaPorSucursal = evaluacion.descartadas.find((d) => d.opcion.precio === 368);
    expect(descartadaPorSucursal).toBeDefined();
    expect(descartadaPorSucursal!.motivo).toContain('mover a una persona de Leucotec');
    expect(mejorOpcion(evaluacion)!.precio).toBe(211);
  });

  it('las deja pasar solo si alguien lo pide a proposito', () => {
    const conSucursal = evaluaOpciones(TARIFAS_CAJA4, CAJAS_CALIFICADAS.caja4, {
      permitirSucursal: true,
    });
    expect(mejorOpcion(conSucursal)!.precio).toBe(209);
  });

  it('dice cuando cobraron por volumen y no por peso real', () => {
    const porVolumen = TARIFAS_CAJA4.map(normalizaTarifa).filter(
      (o) => o.pesoAplicado === 'volumetric',
    );
    expect(porVolumen.length).toBeGreaterThan(0);
  });
});

describe('vigencia del flete', () => {
  // 1 de diciembre de 2026, 18:40 hora del centro de Mexico, en UTC.
  const momento = new Date('2026-12-02T00:40:00Z');

  it('expresa la hora en horario del centro de Mexico, no en UTC', () => {
    const texto = momentoDeConsulta(momento);
    expect(texto).toContain('1 de diciembre de 2026');
    expect(texto).toContain('18:40');
  });

  it('la leyenda dice cuando se calculo y que se vuelve a calcular al enviar', () => {
    const leyenda = leyendaVigencia(momento);
    expect(leyenda).toContain('1 de diciembre de 2026');
    expect(leyenda).toContain('hora de corte');
    expect(leyenda).toContain('se vuelve a calcular al enviar');
  });
});
