import { describe, expect, it } from 'vitest';
import {
  CAJAS_CALIFICADAS,
  cajaParaPedido,
  cajaParaProducto,
  entregaDentroDeCadenaFria,
  pesoFacturable,
  vacunaDeCatalogo,
} from './empaquesEnvio';

describe('peso facturable', () => {
  it('cobra por volumen cuando la caja es ligera y voluminosa', () => {
    expect(pesoFacturable(CAJAS_CALIFICADAS.caja3)).toBeCloseTo(4.2, 2);
    expect(pesoFacturable(CAJAS_CALIFICADAS.caja4)).toBeCloseTo(7.4844, 3);
  });

  it('cobra por peso real en la Caja 6, que pesa mas de lo que abulta', () => {
    expect(pesoFacturable(CAJAS_CALIFICADAS.caja6)).toBe(16);
  });
});

describe('eleccion de caja', () => {
  it('usa la caja mas chica que alcance cuando el envio es local', () => {
    expect(cajaParaPedido('Gardasil 9', 2, false)).toBe(CAJAS_CALIFICADAS.caja3);
  });

  it('se brinca la Caja 3 cuando el envio va por paqueteria', () => {
    expect(cajaParaPedido('Gardasil 9', 2, true)).toBe(CAJAS_CALIFICADAS.caja4);
  });

  it('brinca a la Caja 6 al rebasar el maximo de la Caja 4', () => {
    expect(cajaParaPedido('Gardasil 9', 30, true)).toBe(CAJAS_CALIFICADAS.caja4);
    expect(cajaParaPedido('Gardasil 9', 31, true)).toBe(CAJAS_CALIFICADAS.caja6);
  });

  it('no inventa caja cuando el pedido rebasa la Caja 6', () => {
    expect(cajaParaPedido('Gardasil 9', 75, true)).toBe(CAJAS_CALIFICADAS.caja6);
    expect(cajaParaPedido('Gardasil 9', 76, true)).toBeNull();
  });

  it('nunca ofrece Caja 3 para Comirnaty, que no aplica', () => {
    expect(cajaParaPedido('Comirnaty adulto', 3, false)).toBe(CAJAS_CALIFICADAS.caja4);
  });
});

describe('filtro de cadena fria', () => {
  it('rechaza el servicio barato de 2 a 3 dias para la Caja 4', () => {
    // El caso real: Estafeta Terrestre a Merida, $200, 2-3 dias, contra las
    // 48 horas de autonomia de la Caja 4. Es la tarifa mas barata y es la
    // que echa a perder el biologico.
    expect(entregaDentroDeCadenaFria(CAJAS_CALIFICADAS.caja4, 3)).toBe(false);
    expect(entregaDentroDeCadenaFria(CAJAS_CALIFICADAS.caja4, 2)).toBe(true);
  });

  it('deja pasar el terrestre lento en la Caja 6, que aguanta mas', () => {
    expect(entregaDentroDeCadenaFria(CAJAS_CALIFICADAS.caja6, 3)).toBe(true);
    expect(entregaDentroDeCadenaFria(CAJAS_CALIFICADAS.caja6, 4)).toBe(false);
  });

  it('rechaza el economico de 6 a 8 dias en cualquier caja', () => {
    expect(entregaDentroDeCadenaFria(CAJAS_CALIFICADAS.caja6, 8)).toBe(false);
  });
});

describe('nombres del catalogo', () => {
  it('traduce las marcas que el vendedor ve a la tabla de Leucotec', () => {
    expect(vacunaDeCatalogo('Gardasil 9')).toBe('Gardasil 9');
    expect(vacunaDeCatalogo('Vaxigrip Tetra')).toBe('Vaxigrip');
    expect(vacunaDeCatalogo('Fluzactal Tetra')).toBe('Fluzactal');
    expect(vacunaDeCatalogo('Prevenar 20')).toBe('Prevenar 20');
  });

  it('separa el Comirnaty pediatrico del de adulto', () => {
    expect(vacunaDeCatalogo('Comirnaty XBB pediátrico')).toBe('Comirnaty 4-11 anios');
    expect(vacunaDeCatalogo('Comirnaty XBB adulto')).toBe('Comirnaty adulto');
  });

  it('no inventa caja para lo que Leucotec no documento', () => {
    // Varivax, Havrix y los demas no estan en la tabla de capacidades. Meter
    // biologico en una caja a ojo es peor que pedirle al vendedor que elija.
    expect(vacunaDeCatalogo('Varivax')).toBeNull();
    expect(vacunaDeCatalogo('Havrix + Engerix-B')).toBeNull();
    expect(cajaParaProducto('Varivax', 5, true)).toBeNull();
  });

  it('elige la caja desde el nombre comercial', () => {
    expect(cajaParaProducto('Gardasil 9', 2, true)).toBe(CAJAS_CALIFICADAS.caja4);
    expect(cajaParaProducto('Gardasil 9', 40, true)).toBe(CAJAS_CALIFICADAS.caja6);
  });
});
