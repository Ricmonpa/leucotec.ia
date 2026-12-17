import { describe, expect, it } from 'vitest';
import {
  codificarCotizacion,
  leerCotizacionImprimible,
  resumirCotizacion,
  type CotizacionImprimible,
} from './cotizacionImprimible';
import { sedeNueva } from './calculations';

const base = (): CotizacionImprimible => ({
  folio: 'COT-20261202-0900-01',
  cliente: 'Cliente de prueba',
  empleados: 50,
  lineas: [{ producto: 'GARDASIL 9 - 0.5ML 1 DOSIS JP VPH', codigo: 'BIS120081', dosis: 20, precio: 3700 }],
  sedes: [{ ...sedeNueva(), dosis: 20, jornadaLarga: false }],
  cobrarLogistica: false,
});

const venta = (): CotizacionImprimible => ({
  ...base(),
  tipo: 'producto',
  envio: {
    modo: 'foraneo',
    contenedor: { nombre: 'Caja 4', precioVenta: 644.62, horasCadenaFrio: 48 },
    flete: 211,
    servicio: 'Paquetexpress Standard, 1-2 días',
    leyendaVigencia: 'Flete cotizado el 2 de diciembre de 2026 a las 09:00 h.',
  },
});

describe('la campaña no cambia', () => {
  it('sigue sin cobrar la logistica aparte', () => {
    const r = resumirCotizacion(base());
    expect(r.ventaSinServicio).toBe(false);
    expect(r.total).toBe(74000);
    expect(r.contenedor).toBe(0);
    expect(r.flete).toBe(0);
  });

  it('sigue calculando jornadas y turnos', () => {
    const r = resumirCotizacion(base());
    expect(r.jornadas).toBeGreaterThan(0);
    expect(r.turnos).toBeGreaterThan(0);
  });
});

describe('venta de biologicos sin servicio', () => {
  it('suma el contenedor y el flete al total', () => {
    const r = resumirCotizacion(venta());
    expect(r.ventaSinServicio).toBe(true);
    expect(r.contenedor).toBe(644.62);
    expect(r.flete).toBe(211);
    expect(r.total).toBeCloseTo(74855.62, 2);
  });

  it('nunca cobra la logistica de campaña, aunque venga prendida', () => {
    // Un borrador que traia la casilla de cobrar logistica y se paso a venta
    // sin servicio no puede acabar cobrando enfermeria que nadie va a prestar.
    const r = resumirCotizacion({ ...venta(), cobrarLogistica: true });
    expect(r.total).toBeCloseTo(74855.62, 2);
  });

  it('se sostiene sin contenedor ni flete todavia capturados', () => {
    const r = resumirCotizacion({ ...venta(), envio: { modo: 'local' } });
    expect(r.total).toBe(74000);
    expect(r.contenedor).toBe(0);
  });
});

describe('el enlace de la cotizacion', () => {
  it('lleva y trae la venta sin servicio completa', () => {
    const ida = venta();
    const vuelta = leerCotizacionImprimible(`?c=${codificarCotizacion(ida)}`);
    expect(vuelta).not.toBeNull();
    expect(vuelta!.tipo).toBe('producto');
    expect(vuelta!.envio?.modo).toBe('foraneo');
    expect(vuelta!.envio?.contenedor).toEqual(ida.envio!.contenedor);
    expect(vuelta!.envio?.flete).toBe(211);
    expect(vuelta!.envio?.servicio).toBe('Paquetexpress Standard, 1-2 días');
    expect(resumirCotizacion(vuelta!).total).toBeCloseTo(74855.62, 2);
  });

  it('lleva los kilometros del envio local', () => {
    const ida: CotizacionImprimible = {
      ...venta(),
      envio: { modo: 'local', kilometros: 12, flete: 300 },
    };
    const vuelta = leerCotizacionImprimible(`?c=${codificarCotizacion(ida)}`);
    expect(vuelta!.envio?.modo).toBe('local');
    expect(vuelta!.envio?.kilometros).toBe(12);
    expect(vuelta!.envio?.flete).toBe(300);
  });

  it('el total no cuenta dos veces el flete ni el contenedor', () => {
    // El panel del vendedor sumaba contenedor y flete encima de un total que
    // ya los traia, y le enseñaba un precio inflado (2 de diciembre de 2026).
    const r = resumirCotizacion({
      ...venta(),
      envio: {
        modo: 'local',
        kilometros: 10,
        contenedor: { nombre: 'Caja 4', precioVenta: 644.62, horasCadenaFrio: 48 },
        flete: 250,
      },
    });
    expect(r.total).toBeCloseTo(r.subtotalBiologicos + 644.62 + 250, 2);
    expect(r.contenedor).toBe(644.62);
    expect(r.flete).toBe(250);
  });

  it('la entrega local sin contenedor viaja en el enlace', () => {
    const ida: CotizacionImprimible = {
      ...venta(),
      envio: { modo: 'localSinContenedor', kilometros: 9, flete: 225 },
    };
    const vuelta = leerCotizacionImprimible(`?c=${codificarCotizacion(ida)}`);
    expect(vuelta!.envio?.modo).toBe('localSinContenedor');
    expect(vuelta!.envio?.kilometros).toBe(9);
    expect(vuelta!.envio?.contenedor).toBeUndefined();
    expect(resumirCotizacion(vuelta!).contenedor).toBe(0);
  });

  it('un enlace viejo, de cuando el modo solo tenia dos letras, sigue abriendo', () => {
    // Las cotizaciones que ya se le mandaron a un cliente tienen que seguir
    // abriendo: la liga es el documento.
    const ida: CotizacionImprimible = {
      ...venta(),
      envio: { modo: 'local', kilometros: 12, flete: 300 },
    };
    const vuelta = leerCotizacionImprimible(`?c=${codificarCotizacion(ida)}`);
    expect(vuelta!.envio?.modo).toBe('local');
  });

  it('un enlace de campaña sigue leyendose igual que antes', () => {
    const vuelta = leerCotizacionImprimible(`?c=${codificarCotizacion(base())}`);
    expect(vuelta!.tipo).toBeUndefined();
    expect(vuelta!.envio).toBeUndefined();
    expect(resumirCotizacion(vuelta!).total).toBe(74000);
  });
});
