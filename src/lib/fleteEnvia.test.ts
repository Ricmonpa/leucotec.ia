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
    expect(mejor.precio).toBe(209);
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
  it('marca cuando hay que llevar la caja a una sucursal', () => {
    const ocurre = TARIFAS_CAJA4.find((t) => t.dropOff === 1)!;
    expect(normalizaTarifa(ocurre).recoleccionADomicilio).toBe(false);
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
