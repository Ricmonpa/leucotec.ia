import { describe, expect, it } from 'vitest';
import { envioNuevo, envioSaneado, montoFlete, type Envio } from './envio';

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
