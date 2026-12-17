import { describe, expect, it } from 'vitest';
import {
  envioNuevo,
  envioSaneado,
  esLocal,
  llevaContenedor,
  montoFlete,
  type Envio,
} from './envio';

const envio = (cambios: Partial<Envio>): Envio => ({ ...envioNuevo(), ...cambios });

describe('monto del flete', () => {
  it('calcula el local desde los kilometros', () => {
    expect(montoFlete(envio({ modo: 'local', kilometros: 12 }))).toBe(300);
  });

  it('no cobra local fuera del radio: ese envio va por paqueteria', () => {
    expect(montoFlete(envio({ modo: 'local', kilometros: 25 }))).toBeNull();
  });

  it('lo capturado a mano manda sobre lo calculado', () => {
    expect(montoFlete(envio({ modo: 'local', kilometros: 12, montoCapturado: 180 }))).toBe(180);
  });

  it('ignora la tarifa de paqueteria cuando el envio es local', () => {
    // Si el vendedor consulto un foraneo y luego se paso a local, la tarifa
    // vieja no puede colarse al total.
    expect(montoFlete(envio({ modo: 'local', kilometros: 4, tarifaSugerida: 999 }))).toBe(100);
  });

  it('usa la tarifa sugerida en foraneo', () => {
    expect(montoFlete(envio({ modo: 'foraneo', tarifaSugerida: 395 }))).toBe(395);
  });

  it('sin consultar, el foraneo no tiene flete', () => {
    expect(montoFlete(envio({ modo: 'foraneo' }))).toBeNull();
  });
});

describe('borradores guardados en el navegador', () => {
  it('completa un envio con la forma de una version anterior', () => {
    // El vendedor trae el borrador de ayer. Sin sanearlo, un campo que antes
    // no existia llega como undefined y revienta la pantalla a media visita.
    const viejo = { modo: 'foraneo', cajaManual: null } as unknown as Partial<Envio>;
    const e = envioSaneado(viejo);
    expect(e.modo).toBe('foraneo');
    expect(e.tarifaSugerida).toBeNull();
    expect(e.montoCapturado).toBeNull();
    expect(e.kilometros).toBeNull();
    expect(e.destino).toEqual({ postalCode: '', state: '', city: '', district: '' });
    expect(montoFlete(e)).toBeNull();
  });

  it('respeta lo que el vendedor ya habia capturado', () => {
    const e = envioSaneado({ modo: 'local', kilometros: 8 });
    expect(montoFlete(e)).toBe(200);
  });

  it('sin nada guardado arranca en blanco', () => {
    expect(envioSaneado(undefined)).toEqual(envioNuevo());
  });
});

describe('entrega local sin contenedor', () => {
  // Pedido por el equipo de Leucotec el 17 de diciembre de 2026: cuando
  // BISERMA entrega directo lleva su propia hielera y se la trae de regreso,
  // asi que no hay caja que cobrarle al cliente.
  it('cobra los kilometros igual que el local normal', () => {
    expect(montoFlete(envio({ modo: 'localSinContenedor', kilometros: 12 }))).toBe(300);
  });

  it('sale del radio igual que el local normal', () => {
    expect(montoFlete(envio({ modo: 'localSinContenedor', kilometros: 25 }))).toBeNull();
  });

  it('es un modo local, no uno de paqueteria', () => {
    expect(esLocal('localSinContenedor')).toBe(true);
    expect(esLocal('local')).toBe(true);
    expect(esLocal('foraneo')).toBe(false);
  });

  it('es el unico modo que no vende caja', () => {
    expect(llevaContenedor('localSinContenedor')).toBe(false);
    expect(llevaContenedor('local')).toBe(true);
    // No hay foraneo sin contenedor a proposito: en paqueteria la caja
    // calificada es lo unico que sostiene la cadena de frio.
    expect(llevaContenedor('foraneo')).toBe(true);
  });

  it('sobrevive a un borrador guardado', () => {
    const e = envioSaneado({ modo: 'localSinContenedor', kilometros: 8 });
    expect(e.modo).toBe('localSinContenedor');
    expect(montoFlete(e)).toBe(200);
  });

  it('un modo que ya no existe cae en local, no revienta', () => {
    const viejo = { modo: 'aereo', kilometros: 8 } as unknown as Partial<Envio>;
    expect(envioSaneado(viejo).modo).toBe('local');
  });
});
