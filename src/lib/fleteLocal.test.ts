import { describe, expect, it } from 'vitest';
import { RADIO_LOCAL_KM, TOPE_FLETE_LOCAL, fleteLocal } from './fleteLocal';

describe('flete local con transporte propio', () => {
  it('cobra veinticinco pesos por kilometro', () => {
    const r = fleteLocal(12);
    expect(r.aplica).toBe(true);
    if (r.aplica) expect(r.monto).toBe(300);
  });

  it('cuenta solo la ida, no el regreso de la unidad', () => {
    const r = fleteLocal(10);
    if (r.aplica) expect(r.monto).toBe(250);
  });

  it('acepta justo el limite del radio', () => {
    const r = fleteLocal(RADIO_LOCAL_KM);
    expect(r.aplica).toBe(true);
    if (r.aplica) expect(r.monto).toBe(TOPE_FLETE_LOCAL);
  });

  it('manda a paqueteria lo que pasa del radio, en vez de cobrarlo mas caro', () => {
    const r = fleteLocal(21);
    expect(r.aplica).toBe(false);
    if (!r.aplica) expect(r.motivo).toContain('paquetería');
  });

  it('distingue un dato que falta de un dato invalido', () => {
    const sinCapturar = fleteLocal(null);
    expect(sinCapturar.aplica).toBe(false);
    if (!sinCapturar.aplica) expect(sinCapturar.motivo).toContain('Falta capturar');
    const indefinido = fleteLocal(undefined);
    if (!indefinido.aplica) expect(indefinido.motivo).toContain('Falta capturar');
  });

  it('un destino a cero kilometros no cobra, pero si esta capturado', () => {
    const r = fleteLocal(0);
    expect(r.aplica).toBe(true);
    if (r.aplica) expect(r.monto).toBe(0);
  });

  it('rechaza kilometros invalidos', () => {
    expect(fleteLocal(-1).aplica).toBe(false);
    expect(fleteLocal(Number.NaN).aplica).toBe(false);
  });

  it('un local al limite cuesta mas que un foraneo a Merida', () => {
    // Estafeta Express, Caja 4, CDMX a Merida, 1 de diciembre de 2026: $395.
    // Veinte kilometros de transporte propio: $500. No es un error; es la
    // regla de Leucotec, y conviene que este a la vista.
    expect(TOPE_FLETE_LOCAL).toBe(500);
    expect(TOPE_FLETE_LOCAL).toBeGreaterThan(395);
  });
});
