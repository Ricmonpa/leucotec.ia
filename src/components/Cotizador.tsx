// ---------------------------------------------------------------------------
// Cotizador en línea para vendedores: /cotizador
//
// La segunda puerta del vendedor. La primera es el Sheet de Martin; las dos
// terminan en la misma cotización impresa (/cotizacion).
//
// Sigue el orden del Excel de Martin —cliente, vacunas, logística— para que
// el equipo, que ya está entrenado en ese formato, lo reconozca sin volver a
// aprender. Lo que el Excel no puede hacer y esto sí: usarse cómodo desde el
// celular, guardar el historial y sacar la cotización formal de un clic.
//
// Los costos de compra NO viven aquí: este sitio es público. El semáforo de
// margen lo calcula el Sheet, que es privado, y sólo regresa OK o REVISAR.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  FilePlus2,
  Loader2,
  Plus,
  Printer,
  ShieldCheck,
  Syringe,
  TrendingUp,
  Truck,
  UserRound,
  X,
} from 'lucide-react';
import { Field } from './ui/Field';
import { SedesCampana } from './SedesCampana';
import { datosDe, dosisDeEsquema, dosisPorCaja, rangosDeEdad, tieneEsquema } from '../lib/catalogoProductos';
import { cargarCatalogo, catalogoGuardado, type ProductoHoja } from '../lib/catalogoHoja';
import { descuadreDosis, formatNumber, sedeNueva, type Sede } from '../lib/calculations';
import {
  codificarCotizacion,
  nuevoFolio,
  resumirCotizacion,
  type CondicionPago,
  type CotizacionImprimible,
  type LineaCotizacion,
} from '../lib/cotizacionImprimible';
import { revisarMargenCotizacion, type EstadoMargen } from '../lib/cotizador';
import { cerrarSesion, leerSesion, type Sesion } from '../lib/sesion';
import { EntradaCotizador } from './EntradaCotizador';
import { MAX_SEDES } from '../hooks/useRoiCalculator';
import {
  envioNuevo,
  envioSaneado,
  llevaContenedor,
  montoFlete,
  type Envio,
} from '../lib/envio';
import { CAJAS_CALIFICADAS, cajaParaProducto } from '../lib/empaquesEnvio';
import { BloqueEnvio } from './BloqueEnvio';

/** Su Excel cotiza hasta ocho vacunas por campaña. */
const MAX_LINEAS = 8;

const CLAVE_BORRADOR = 'leucotec.cotizador.borrador';
/**
 * Folios ya ocupados en este navegador. Sirven para dos cosas: que dos
 * cotizaciones del mismo minuto no compartan folio, y para avisar cuando se
 * intenta imprimir otra vez con un folio que ya salió impreso.
 */
const CLAVE_FOLIOS = 'leucotec.cotizador.folios';

function foliosUsados(): string[] {
  try {
    const crudo = localStorage.getItem(CLAVE_FOLIOS);
    const lista = crudo ? (JSON.parse(crudo) as string[]) : [];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

/** Se apunta el folio al imprimirlo o al guardarlo: ya no se puede reusar. */
function apuntarFolio(folio: string) {
  try {
    const lista = foliosUsados();
    if (!lista.includes(folio)) {
      // Se guardan los últimos 200: alcanza para el historial de un vendedor.
      localStorage.setItem(CLAVE_FOLIOS, JSON.stringify([...lista, folio].slice(-200)));
    }
  } catch {
    /* sin almacenamiento: no se puede llevar la cuenta */
  }
}

interface Borrador {
  /**
   * El folio viaja con el borrador: si cambiara al recargar, la cotización
   * impresa ya no coincidiría con la que quedó en el historial.
   */
  folio: string;
  vendedor: string;
  cliente: string;
  empleados: number;
  /** Costo de un día sin el empleado. Lo usa la propuesta de retorno. */
  costoDia?: number;
  lineas: LineaCaptura[];
  sedes: Sede[];
  /** Contado o crédito. Martin: la tarjeta es aparte y opcional. */
  pago?: CondicionPago;
  /**
   * Campaña con servicio de aplicación, como opera hoy, o venta de biológicos
   * sin servicio. En la venta sin servicio no hay enfermería, traslados ni
   * insumos de aplicación: hay contenedor y envío.
   */
  tipo?: TipoCotizacion;
  envio?: Envio;
}

type TipoCotizacion = 'campana' | 'producto';

/**
 * Un renglón tal como lo capturó el vendedor. Si `caja` está prendido,
 * `dosis` son cajas y `precio` es por caja; la cotización siempre sale en
 * dosis (ver `enDosis`).
 */
type LineaCaptura = LineaCotizacion & {
  caja?: boolean;
  /** Esquema completo: todas las dosis del tratamiento, no sólo la inicial. */
  esquema?: boolean;
};

/**
 * Convierte la captura a dosis. 2 cajas de 10 a $9,500 salen como 20 dosis a
 * $950: el importe, el costo, los insumos y el semáforo quedan idénticos a
 * haberlo capturado en dosis.
 */
function enDosis(l: LineaCaptura): LineaCotizacion {
  const k = l.caja ? dosisPorCaja(l.codigo) : 1;
  // Esquema completo: 50 personas de Gardasil de 15 años o más son 150 dosis.
  // El precio es siempre por dosis, así que no se divide.
  const e = l.esquema ? dosisDeEsquema(l.codigo, l.rango) : 1;
  const personas = l.dosis * k;
  return {
    producto: l.producto,
    ...(l.codigo ? { codigo: l.codigo } : {}),
    dosis: personas * e,
    precio: k > 1 ? l.precio / k : l.precio,
    ...(e > 1 ? { personas, dosisPorPersona: e, ...(l.rango ? { rango: l.rango } : {}) } : {}),
  };
}

const lineaVacia = (): LineaCaptura => ({ producto: '', dosis: 0, precio: 0 });

function borradorNuevo(vendedor = ''): Borrador {
  return {
    folio: nuevoFolio(new Date(), foliosUsados()),
    vendedor,
    cliente: '',
    empleados: 0,
    lineas: [lineaVacia()],
    pago: 'Contado',
    tipo: 'campana',
    envio: envioNuevo(),
    // Arranca como la hoja de Martin: una sede local de 1 a 4 horas.
    sedes: [{ ...sedeNueva(), jornadaLarga: false }],
  };
}

/**
 * Lo que el vendedor lleva capturado sobrevive a una recarga o a que se le
 * cierre el navegador del celular a media visita. Si el almacenamiento no
 * está disponible, simplemente arranca en blanco.
 */
function leerBorrador(): Borrador {
  try {
    const crudo = localStorage.getItem(CLAVE_BORRADOR);
    if (crudo) {
      const b = JSON.parse(crudo) as Borrador;
      if (Array.isArray(b.lineas) && Array.isArray(b.sedes) && b.sedes.length) {
        return {
          ...b,
          folio: b.folio || nuevoFolio(new Date(), foliosUsados()),
          envio: envioSaneado(b.envio),
        };
      }
    }
  } catch {
    /* sin almacenamiento: se arranca en blanco */
  }
  return borradorNuevo();
}

/**
 * Agrupa el catálogo de la hoja por enfermedad para el selector. Lo que no
 * tiene enfermedad asignada (pediátricos, tuberculina…) va al final.
 */
function agruparCatalogo(catalogo: ProductoHoja[]): [string, ProductoHoja[]][] {
  const grupos = new Map<string, ProductoHoja[]>();
  for (const p of catalogo) {
    const g = datosDe(p.codigo).enfermedad ?? 'Otros productos';
    grupos.set(g, [...(grupos.get(g) ?? []), p]);
  }
  const otros = grupos.get('Otros productos');
  grupos.delete('Otros productos');
  return [...grupos.entries(), ...(otros ? [['Otros productos', otros] as [string, ProductoHoja[]]] : [])];
}

const dinero = (v: number) =>
  new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v);

const inputBase =
  'w-full rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2.5 text-slate-800 ' +
  'transition-all focus:border-brand-primary focus:bg-white focus:outline-none ' +
  'focus:ring-2 focus:ring-brand-primary/30';

function Bloque({
  n,
  icono: Icono,
  titulo,
  children,
  nota,
}: {
  n: number;
  icono: typeof Syringe;
  titulo: string;
  nota?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <h2 className="flex shrink-0 items-center gap-2 text-base font-bold text-brand-dark">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-primary text-xs text-white">
            {n}
          </span>
          <Icono className="h-4 w-4 text-brand-secondary" />
          {titulo}
        </h2>
        {nota && <p className="text-[11px] text-slate-400 sm:max-w-[18rem] sm:text-right">{nota}</p>}
      </div>
      {children}
    </section>
  );
}

/**
 * El cotizador es de uso interno: sin sesión del equipo de Leucotec se pide
 * correo y código. La protección real está en el Sheet, que sólo entrega el %
 * de margen a sesiones que él mismo firmó.
 */
export function Cotizador() {
  const [sesion, setSesion] = useState<Sesion | null>(leerSesion);
  if (!sesion) return <EntradaCotizador onEntrar={setSesion} />;
  return (
    <CotizadorInterno
      sesion={sesion}
      onSalir={() => {
        cerrarSesion();
        setSesion(null);
      }}
    />
  );
}

function CotizadorInterno({ sesion, onSalir }: { sesion: Sesion; onSalir: () => void }) {
  const [b, setB] = useState<Borrador>(leerBorrador);
  const [estado, setEstado] = useState<EstadoMargen | null>(null);
  const [margen, setMargen] = useState<number | null>(null);
  const [revisando, setRevisando] = useState(false);

  useEffect(() => {
    document.title = 'Cotizador Leucotec';
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_BORRADOR, JSON.stringify(b));
    } catch {
      /* sin almacenamiento: no pasa nada, sólo no se recuerda */
    }
  }, [b]);

  // El catálogo lo mantiene Martin en su hoja. Se arranca con la copia local y
  // se refresca en cuanto responde la hoja.
  const [catalogo, setCatalogo] = useState<ProductoHoja[]>(catalogoGuardado);
  useEffect(() => {
    cargarCatalogo().then((c) => c && setCatalogo(c));
  }, []);
  const grupos = useMemo(() => agruparCatalogo(catalogo), [catalogo]);

  /**
   * Cualquier cambio invalida el semáforo. Un "OK" que quedó de un precio
   * anterior es peor que no tener semáforo: le da confianza al vendedor en un
   * precio que ya no es el que va a imprimir.
   */
  const cambiar = (f: (actual: Borrador) => Borrador) => {
    setB(f);
    setEstado(null);
    setMargen(null);
  };

  const tipo: TipoCotizacion = b.tipo ?? 'campana';
  const ventaSinServicio = tipo === 'producto';
  const envio: Envio = envioSaneado(b.envio);
  // El contenedor se decide por el primer renglon capturado: es el producto
  // que el vendedor esta cotizando. Si mas adelante hace falta mezclar
  // productos en un mismo envio, se elige la caja a mano.
  const primeraLinea = b.lineas.find((l) => l.producto) ?? b.lineas[0];
  // En el modo sin contenedor no se cobra caja, aunque el borrador traiga una
  // elegida a mano de antes de cambiar de modo.
  const cajaEnvio = !llevaContenedor(envio.modo)
    ? null
    : envio.cajaManual
      ? CAJAS_CALIFICADAS[envio.cajaManual]
      : cajaParaProducto(
          primeraLinea?.producto ?? '',
          primeraLinea?.dosis ?? 0,
          envio.modo === 'foraneo',
        );
  const flete = montoFlete(envio);

  const { folio } = b;
  const cotizacion: CotizacionImprimible = useMemo(
    () => ({
      folio,
      cliente: b.cliente.trim(),
      empleados: b.empleados,
      lineas: b.lineas.map(enDosis),
      pago: b.pago ?? 'Contado',
      sedes: b.sedes,
      cobrarLogistica: false,
      costoDia: b.costoDia || 0,
      ...(ventaSinServicio
        ? {
            tipo: 'producto' as const,
            envio: {
              modo: envio.modo,
              ...(envio.modo === 'local' && envio.kilometros
                ? { kilometros: envio.kilometros }
                : {}),
              ...(cajaEnvio
                ? {
                    contenedor: {
                      nombre: cajaEnvio.nombre,
                      precioVenta: cajaEnvio.precioVenta,
                      horasCadenaFrio: cajaEnvio.horasCadenaFrio,
                    },
                  }
                : {}),
              ...(flete !== null ? { flete } : {}),
              // El servicio y la leyenda solo tienen sentido con la tarifa que
              // los produjo: si el vendedor escribio su propio monto, imprimir
              // "Paquetexpress, dia siguiente" seria afirmar algo que ya no es.
              ...(envio.montoCapturado === null && envio.servicioSugerido
                ? { servicio: envio.servicioSugerido }
                : {}),
              ...(envio.montoCapturado === null && envio.leyendaVigencia
                ? { leyendaVigencia: envio.leyendaVigencia }
                : {}),
            },
          }
        : {}),
    }),
    [b, folio, ventaSinServicio, envio, cajaEnvio, flete],
  );
  const r = useMemo(() => resumirCotizacion(cotizacion), [cotizacion]);
  const listaParaImprimir = r.lineas.length > 0;
  // Con las dosis por sede descuadradas la logística está mal calculada: el
  // semáforo no se consulta, igual que en la hoja de Martin.
  const descuadre = descuadreDosis(r.logistica);

  const setLinea = <K extends keyof LineaCaptura>(i: number, campo: K, valor: LineaCaptura[K]) =>
    cambiar((x) => ({
      ...x,
      lineas: x.lineas.map((l, j) => (j === i ? { ...l, [campo]: valor } : l)),
    }));

  const elegirProducto = (i: number, codigo: string) => {
    const p = catalogo.find((x) => x.codigo === codigo);
    cambiar((x) => ({
      ...x,
      lineas: x.lineas.map((l, j) =>
        // Al elegir el producto se carga su precio de lista; el vendedor lo
        // puede ajustar, igual que en la hoja de Martin.
        j === i
          ? {
              ...l,
              codigo: p?.codigo,
              producto: p?.descripcion ?? '',
              caja: false,
              precio: datosDe(p?.codigo).precio ?? 0,
            }
          : l,
      ),
    }));
  };

  /**
   * Cambia entre dosis y cajas sin cambiar la campaña: 20 dosis a $950 pasan
   * a 2 cajas a $9,500, y de regreso.
   */
  const cambiarUnidad = (i: number, caja: boolean) =>
    cambiar((x) => ({
      ...x,
      lineas: x.lineas.map((l, j) => {
        if (j !== i || !!l.caja === caja) return l;
        const k = dosisPorCaja(l.codigo);
        return caja
          ? { ...l, caja, dosis: l.dosis / k, precio: l.precio * k }
          : { ...l, caja, dosis: l.dosis * k, precio: l.precio / k };
      }),
    }));

  const setSedeCampo = <K extends keyof Sede>(i: number, campo: K, valor: Sede[K]) =>
    cambiar((x) => ({
      ...x,
      sedes: x.sedes.map((s, j) => (j === i ? { ...s, [campo]: valor } : s)),
    }));

  async function revisar() {
    setRevisando(true);
    const envio = await revisarMargenCotizacion(cotizacion, b.vendedor.trim() || sesion.correo, sesion.token);
    setEstado(envio.estado);
    setMargen(envio.margen ?? null);
    // Queda en el historial de Leucotec con este folio: ya no se reusa.
    if (envio.estado !== 'SIN_CONEXION') apuntarFolio(envio.folio);
    setRevisando(false);
  }

  /**
   * Imprime, y deja el folio apartado. Si ese folio ya se imprimió, se ofrece
   * uno nuevo: dos cotizaciones distintas con el mismo número descuadran el
   * control de Leucotec.
   */
  function imprimir() {
    let actual = cotizacion;
    if (foliosUsados().includes(b.folio)) {
      const seguir = window.confirm(
        `El folio ${b.folio} ya se imprimió. ¿Generar un folio nuevo para esta cotización?`,
      );
      if (seguir) {
        const folio = nuevoFolio(new Date(), foliosUsados());
        setB((x) => ({ ...x, folio }));
        actual = { ...cotizacion, folio };
      }
    }
    apuntarFolio(actual.folio);
    window.open(`/cotizacion?c=${codificarCotizacion(actual)}`, '_blank', 'noopener');
  }

  function verRetorno() {
    window.open(`/propuesta?c=${codificarCotizacion(cotizacion)}`, '_blank', 'noopener');
  }

  function nueva() {
    if (!window.confirm('¿Empezar una cotización nueva? Se borra lo que llevas capturado.')) return;
    apuntarFolio(b.folio);
    setB(borradorNuevo(b.vendedor));
    setEstado(null);
    setMargen(null);
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800">
      {/* ---------------- Barra superior ---------------- */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/logo-leucotec.png" alt="Grupo Leucotec" className="h-7 w-auto sm:h-9" />
            <div className="hidden border-l border-slate-200 pl-3 sm:block">
              <p className="text-sm font-bold uppercase tracking-wider text-brand-dark">Cotizador</p>
              <p className="text-[10px] uppercase tracking-wide text-slate-400">Uso interno · ventas</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-slate-400 md:inline">Folio {folio}</span>
            <button
              type="button"
              onClick={onSalir}
              title={`Sesión de ${sesion.correo}. Clic para salir.`}
              className="hidden max-w-[12rem] truncate rounded-full border border-slate-200 px-3 py-2 text-xs text-slate-500 hover:text-brand-primary lg:inline"
            >
              {sesion.correo} · salir
            </button>
            <button
              type="button"
              onClick={nueva}
              title="Cotización nueva"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 hover:text-brand-primary"
            >
              <FilePlus2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={imprimir}
              disabled={!listaParaImprimir}
              className="flex items-center gap-2 rounded-full bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white shadow-md transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
            >
              <Printer className="h-4 w-4" />
              <span className="hidden sm:inline">Imprimir cotización</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 md:px-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* ------------- Tipo de cotización ------------- */}
          <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-100 bg-white p-2 shadow-sm">
            {(
              [
                ['campana', 'Campaña con aplicación', 'Enfermería, traslados e insumos, como opera hoy.'],
                ['producto', 'Venta sin servicio', 'Sólo biológico, contenedor y envío.'],
              ] as const
            ).map(([valor, titulo, nota]) => (
              <button
                key={valor}
                type="button"
                onClick={() => cambiar((x) => ({ ...x, tipo: valor }))}
                className={`flex-1 rounded-xl px-4 py-3 text-left transition ${
                  tipo === valor
                    ? 'bg-brand-dark text-white shadow'
                    : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="block text-sm font-bold">{titulo}</span>
                <span
                  className={`block text-[11px] ${tipo === valor ? 'text-white/70' : 'text-slate-400'}`}
                >
                  {nota}
                </span>
              </button>
            ))}
          </div>

          {/* ---------------- 1. Cliente ---------------- */}
          <Bloque n={1} icono={UserRound} titulo="Cliente">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Empresa
                </label>
                <input
                  type="text"
                  value={b.cliente}
                  placeholder="Nombre del cliente"
                  onChange={(e) => cambiar((x) => ({ ...x, cliente: e.target.value }))}
                  className={inputBase}
                />
              </div>
              <Field
                verde
                type="number"
                label="Plantilla"
                min={0}
                value={b.empleados}
                onChange={(v) => cambiar((x) => ({ ...x, empleados: v }))}
              />
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Condiciones de pago
                </label>
                <select
                  value={b.pago ?? 'Contado'}
                  onChange={(e) => cambiar((x) => ({ ...x, pago: e.target.value as CondicionPago }))}
                  className={inputBase}
                >
                  <option value="Contado">Contado</option>
                  <option value="Crédito">Crédito</option>
                </select>
              </div>
              {/* En la venta sin servicio nadie se ausenta de nada: no hay
                  campaña ni propuesta de retorno. Pedirlo confundia al
                  vendedor (Beatriz Robles, 17 de diciembre de 2026). */}
              {!ventaSinServicio && (
                <div className="sm:col-span-3">
                  <Field
                    verde
                    type="number"
                    label="Costo de un día de ausencia"
                    prefix="$"
                    min={0}
                    value={b.costoDia ?? 0}
                    hint="Sueldo diario con carga social. Sólo lo usa la propuesta de retorno; si lo dejas en 0 se usa una referencia de $1,300."
                    onChange={(v) => cambiar((x) => ({ ...x, costoDia: v }))}
                  />
                </div>
              )}
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Tu nombre
                </label>
                <input
                  type="text"
                  value={b.vendedor}
                  placeholder="Queda en el historial de cotizaciones"
                  onChange={(e) => setB((x) => ({ ...x, vendedor: e.target.value }))}
                  className={inputBase}
                />
              </div>
            </div>
          </Bloque>

          {/* ---------------- 2. Vacunas ---------------- */}
          <Bloque
            n={2}
            icono={Syringe}
            titulo="Vacunas"
            nota="El precio se carga de la lista al elegir el producto. Ajústalo si negociaste otro."
          >
            <div className="space-y-3">
              {b.lineas.map((l, i) => (
                <div
                  key={i}
                  className="grid grid-cols-12 items-end gap-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3"
                >
                  <div className="col-span-12 sm:col-span-5">
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Vacuna {i + 1}
                    </label>
                    <select
                      value={l.codigo ?? ''}
                      onChange={(e) => elegirProducto(i, e.target.value)}
                      className={inputBase}
                    >
                      <option value="">
                        {catalogo.length ? 'Elige el producto…' : 'Cargando el catálogo de la hoja…'}
                      </option>
                      {grupos.map(([enfermedad, productos]) => (
                        <optgroup key={enfermedad} label={enfermedad}>
                          {productos.map((p) => (
                            <option key={p.codigo} value={p.codigo}>
                              {p.descripcion}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    {tieneEsquema(l.codigo) && (
                      <div className="mt-1.5 space-y-1.5 rounded-lg bg-white p-2 ring-1 ring-slate-200">
                        <div className="flex flex-wrap items-center gap-1 text-[11px]">
                          <span className="mr-1 text-slate-400">Cotizar:</span>
                          {[
                            [false, 'Dosis inicial'],
                            [true, 'Esquema completo'],
                          ].map(([completo, texto]) => (
                            <button
                              key={String(completo)}
                              type="button"
                              onClick={() => setLinea(i, 'esquema', completo as boolean)}
                              className={`rounded-full px-2.5 py-0.5 font-semibold transition-colors ${
                                !!l.esquema === completo
                                  ? 'bg-brand-dark text-white'
                                  : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-brand-dark'
                              }`}
                            >
                              {texto as string}
                            </button>
                          ))}
                        </div>
                        {rangosDeEdad(l.codigo).length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 text-[11px]">
                            <span className="mr-1 text-slate-400">Edad:</span>
                            {rangosDeEdad(l.codigo).map((rango) => (
                              <button
                                key={rango}
                                type="button"
                                onClick={() => setLinea(i, 'rango', rango)}
                                className={`rounded-full px-2.5 py-0.5 font-semibold transition-colors ${
                                  (l.rango ?? rangosDeEdad(l.codigo)[0]) === rango
                                    ? 'bg-brand-dark text-white'
                                    : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-brand-dark'
                                }`}
                              >
                                {rango}
                              </button>
                            ))}
                          </div>
                        )}
                        <p className="text-[11px] leading-snug text-slate-400">
                          {l.esquema
                            ? `Esquema completo: ${dosisDeEsquema(l.codigo, l.rango)} dosis por persona. Aparta precio y biológico para todo el tratamiento.`
                            : 'Sólo la primera dosis. El refuerzo se cotiza después.'}
                        </p>
                      </div>
                    )}
                    {dosisPorCaja(l.codigo) > 1 && (
                      <div className="mt-1.5 flex items-center gap-1 text-[11px]">
                        <span className="mr-1 text-slate-400">Capturar en:</span>
                        {[
                          [false, 'Dosis'],
                          [true, `Cajas de ${dosisPorCaja(l.codigo)}`],
                        ].map(([enCaja, texto]) => (
                          <button
                            key={String(enCaja)}
                            type="button"
                            onClick={() => cambiarUnidad(i, enCaja as boolean)}
                            className={`rounded-full px-2.5 py-0.5 font-semibold transition-colors ${
                              !!l.caja === enCaja
                                ? 'bg-brand-dark text-white'
                                : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-brand-dark'
                            }`}
                          >
                            {texto as string}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <Field
                    verde
                    type="number"
                    label={l.caja ? 'Cajas' : l.esquema ? 'Personas' : 'Dosis'}
                    min={0}
                    value={l.dosis}
                    onChange={(v) => setLinea(i, 'dosis', v)}
                    hint={
                      l.dosis > 0 && (l.caja || l.esquema)
                        ? `= ${formatNumber(enDosis(l).dosis)} dosis` +
                          (l.caja ? ` a ${dinero(enDosis(l).precio)}` : '')
                        : undefined
                    }
                    className="col-span-5 sm:col-span-2"
                  />
                  <Field
                    verde
                    type="number"
                    label={l.caja ? 'Precio por caja' : 'Precio unitario'}
                    prefix="$"
                    min={0}
                    value={l.precio}
                    onChange={(v) => setLinea(i, 'precio', v)}
                    className="col-span-7 sm:col-span-3"
                  />
                  <div className="col-span-12 flex items-center justify-end gap-1 sm:col-span-2 sm:pb-2.5">
                    <span className="text-right text-sm font-bold tabular-nums text-brand-dark">
                      {enDosis(l).dosis * enDosis(l).precio > 0
                        ? dinero(enDosis(l).dosis * enDosis(l).precio)
                        : '—'}
                    </span>
                    {b.lineas.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          cambiar((x) => ({ ...x, lineas: x.lineas.filter((_, j) => j !== i) }))
                        }
                        aria-label={`Quitar vacuna ${i + 1}`}
                        className="shrink-0 rounded p-1 text-slate-300 hover:bg-white hover:text-brand-primary"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {b.lineas.length < MAX_LINEAS && (
              <button
                type="button"
                onClick={() => cambiar((x) => ({ ...x, lineas: [...x.lineas, lineaVacia()] }))}
                className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2.5 text-sm font-bold text-slate-400 transition-colors hover:border-brand-primary hover:text-brand-primary"
              >
                <Plus className="h-4 w-4" />
                Agregar vacuna
              </button>
            )}
          </Bloque>

          {/* ---------------- 3. Logística o envío ---------------- */}
          {ventaSinServicio ? (
            <Bloque
              n={3}
              icono={Truck}
              titulo="Envío"
              nota="Sin servicio de aplicación no hay enfermería, traslados ni insumos: hay contenedor y flete."
            >
              <BloqueEnvio
                envio={envio}
                setEnvio={(f) => cambiar((x) => ({ ...x, envio: f(x.envio ?? envioNuevo()) }))}
                producto={primeraLinea?.producto ?? ''}
                piezas={primeraLinea?.dosis ?? 0}
              />
            </Bloque>
          ) : (
          <Bloque
            n={3}
            icono={Truck}
            titulo="Logística de la campaña"
            nota="Hasta cuatro sedes. Pueden operar al mismo tiempo: cada una lleva su propio equipo."
          >
            <SedesCampana
              verde
              sedes={b.sedes}
              logistica={r.logistica}
              setSedeCampo={setSedeCampo}
              agregarSede={() =>
                cambiar((x) =>
                  x.sedes.length >= MAX_SEDES ? x : { ...x, sedes: [...x.sedes, sedeNueva()] },
                )
              }
              quitarSede={(i) =>
                cambiar((x) =>
                  x.sedes.length <= 1 ? x : { ...x, sedes: x.sedes.filter((_, j) => j !== i) },
                )
              }
            />
          </Bloque>
          )}
        </div>

        {/* ---------------- Resumen ---------------- */}
        <aside className="lg:col-span-4">
          <div className="space-y-4 lg:sticky lg:top-24">
            <section className="overflow-hidden rounded-2xl bg-brand-dark text-white shadow-xl">
              <div className="p-5">
                <p className="text-[11px] uppercase tracking-widest text-white/60">
                  {ventaSinServicio ? 'Precio total de la venta' : 'Precio total de la campaña'}
                </p>
                {/* r.total ya trae el contenedor y el flete adentro: sumarlos
                    otra vez le enseñaba al vendedor un precio inflado. */}
                <p className="mt-1 text-3xl font-extrabold tabular-nums">{dinero(r.total)}</p>
                <p className="mt-1 text-xs text-white/60">
                  {cotizacion.cliente || 'Sin cliente'} · {formatNumber(r.dosisTotales)} dosis
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-px bg-white/10 text-sm">
                {(ventaSinServicio
                  ? [
                      ['Productos', String(r.lineas.length)],
                      ['Piezas', formatNumber(r.dosisTotales)],
                      ['Contenedor', cajaEnvio ? cajaEnvio.nombre : '—'],
                      ['Flete', flete === null ? 'falta' : dinero(flete)],
                    ]
                  : [
                      ['Vacunas', String(r.lineas.length)],
                      ['Sedes', String(r.logistica.sedes.length)],
                      ['Jornadas', formatNumber(r.jornadas)],
                      ['Turnos enfermería', formatNumber(r.turnos)],
                    ]
                ).map(([k, v]) => (
                  <div key={k} className="bg-brand-dark px-5 py-3">
                    <dt className="text-[10px] uppercase tracking-wide text-white/50">{k}</dt>
                    <dd className="font-bold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="border-t border-white/10 px-5 py-3 text-xs text-white/70">
                {ventaSinServicio ? (
                  <>
                    Biológico <strong className="text-white">{dinero(r.subtotalBiologicos)}</strong>
                    {r.contenedor > 0 && <> · contenedor <strong className="text-white">{dinero(r.contenedor)}</strong></>}
                    {flete !== null && <> · flete <strong className="text-white">{dinero(r.flete)}</strong></>}
                    <span className="block text-[10px] text-white/50">
                      Sin servicio de aplicación: no se cobran enfermería, traslados ni insumos, y
                      el contenedor y el flete sí van como cargo aparte.
                    </span>
                  </>
                ) : (
                  <>
                    Logística calculada:{' '}
                    <strong className="text-white">{dinero(r.logistica.total)}</strong>
                    <span className="block text-[10px] text-white/50">
                      Enfermeras, traslado, insumos y RPBI. No va como cargo aparte: tu precio por dosis tiene que cubrirla.
                    </span>
                  </>
                )}
              </div>
            </section>

            {/* Semáforo de margen: lo decide el Sheet, que es privado. */}
            <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <p className="flex items-center gap-2 text-sm font-bold text-brand-dark">
                <ShieldCheck className="h-4 w-4 text-brand-secondary" />
                Margen
              </p>
              <div className="mt-3">
                {(descuadre || estado === 'REVISAR_DOSIS') && (
                  <div className="rounded-lg bg-red-50 px-3 py-2.5 text-brand-primary">
                    <p className="flex items-center gap-2 text-sm font-bold">
                      <AlertTriangle className="h-5 w-5" /> revisar dosis por sede
                    </p>
                    <p className="mt-1 text-[11px] leading-snug">
                      {descuadre === 'sede-sin-dosis'
                        ? 'Hay una sede sin dosis. Asígnale dosis o quítala.'
                        : 'Las dosis de las sedes no suman el total de la campaña.'}{' '}
                      Mientras no cuadren, el margen no se puede revisar.
                    </p>
                  </div>
                )}
                {!descuadre && estado === 'OK' && (
                  <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-700">
                    <CheckCircle2 className="h-5 w-5" /> ok · el precio aguanta
                    {margen !== null && <span className="ml-auto tabular-nums">{margen.toFixed(1)}%</span>}
                  </p>
                )}
                {!descuadre && estado === 'REVISAR' && (
                  <p className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm font-bold text-brand-primary">
                    <AlertTriangle className="h-5 w-5" /> revisar precios
                    {margen !== null && <span className="ml-auto tabular-nums">{margen.toFixed(1)}%</span>}
                  </p>
                )}
                {!descuadre && estado === 'SIN_CONEXION' && (
                  <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
                    No se pudo consultar el cotizador de Leucotec. Revisa tu conexión e intenta otra vez.
                  </p>
                )}
                {!descuadre && estado === null && (
                  <p className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
                    <CircleDashed className="h-4 w-4" /> Sin revisar con los precios actuales
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={revisar}
                disabled={!listaParaImprimir || revisando || !!descuadre}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-brand-dark py-2.5 text-sm font-bold text-brand-dark transition-colors hover:bg-brand-dark hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                {revisando ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                {revisando ? 'Revisando…' : 'Revisar margen y guardar'}
              </button>
              <p className="mt-2 text-[11px] leading-snug text-slate-400">
                Se compara contra el margen mínimo de Leucotec y queda guardada en el historial con el folio{' '}
                {folio}. El % es la ganancia de la campaña con los costos de la hoja de Martin; los costos no se muestran.
              </p>
            </section>

            <button
              type="button"
              onClick={imprimir}
              disabled={!listaParaImprimir}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-primary py-4 text-base font-bold text-white shadow-lg transition-transform hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100"
            >
              <Printer className="h-5 w-5" />
              Imprimir cotización
            </button>
            {!ventaSinServicio && (
            <button
              type="button"
              onClick={verRetorno}
              disabled={!listaParaImprimir}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand-dark bg-white py-3.5 text-sm font-bold text-brand-dark transition-colors hover:bg-brand-dark hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <TrendingUp className="h-5 w-5" />
              Ver retorno de la inversión
            </button>
            )}
            {!listaParaImprimir && (
              <p className="text-center text-xs text-slate-400">Elige al menos una vacuna con dosis.</p>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}
