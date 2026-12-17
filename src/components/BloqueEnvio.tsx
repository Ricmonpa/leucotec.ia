// ---------------------------------------------------------------------------
// Envío de la venta sin servicio de aplicación.
//
// Tres caminos, los de Leucotec: dentro de 20 km va con transporte propio a
// $25 por kilómetro de ida; más lejos va por paquetería. En los dos la
// mercancía viaja en una caja calificada que se le cobra al cliente.
//
// El tercero es ese mismo local pero sin contenedor, para cuando Leucotec
// entrega en mano con su hielera y se la lleva de regreso: no hay caja que
// vender. No existe el equivalente foráneo, y es a propósito.
//
// La celda de captura manual nunca se esconde. El automático propone; el
// vendedor decide.
// ---------------------------------------------------------------------------

import { useState } from 'react';
import { AlertTriangle, Box, CheckCircle2, Loader2, Truck } from 'lucide-react';
import { CAJAS_CALIFICADAS, cajaParaProducto, vacunaDeCatalogo } from '../lib/empaquesEnvio';
import type { CajaCalificada } from '../lib/empaquesEnvio';
import { RADIO_LOCAL_KM, TARIFA_LOCAL_POR_KM, fleteLocal } from '../lib/fleteLocal';
import {
  MODOS_ENVIO,
  ORIGEN_ALMACEN,
  consultarFlete,
  esFallo,
  llevaContenedor,
  montoFlete,
  origenConfigurado,
  type Envio,
  type ModoEnvio,
  type RespuestaFlete,
} from '../lib/envio';
import { Field } from './ui/Field';

const dinero = (n: number) =>
  (Number.isFinite(n) ? n : 0).toLocaleString('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 2,
  });

type ClaveCaja = 'caja3' | 'caja4' | 'caja6';
const CLAVES_CAJA: ClaveCaja[] = ['caja3', 'caja4', 'caja6'];

const ETIQUETA_MODO: Record<ModoEnvio, string> = {
  local: `Local, hasta ${RADIO_LOCAL_KM} km`,
  localSinContenedor: 'Local, sin contenedor',
  foraneo: 'Foráneo, por paquetería',
};

interface Props {
  envio: Envio;
  setEnvio: (cambio: (e: Envio) => Envio) => void;
  /** Producto principal de la cotización: de él sale la caja. */
  producto: string;
  /** Piezas del producto principal. */
  piezas: number;
}

export function BloqueEnvio({ envio, setEnvio, producto, piezas }: Props) {
  const [consultando, setConsultando] = useState(false);
  const [respuesta, setRespuesta] = useState<RespuestaFlete | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const [verDescartadas, setVerDescartadas] = useState(false);

  const foraneo = envio.modo === 'foraneo';
  const conContenedor = llevaContenedor(envio.modo);
  const cajaAutomatica = cajaParaProducto(producto, piezas, foraneo);
  // Sin contenedor no hay caja ni cuando el vendedor eligio una a mano antes
  // de cambiar de modo: lo que manda es el modo, no un residuo del borrador.
  const caja: CajaCalificada | null = !conContenedor
    ? null
    : envio.cajaManual
      ? CAJAS_CALIFICADAS[envio.cajaManual]
      : cajaAutomatica;
  const sinCapacidad =
    conContenedor && !cajaAutomatica && !!producto && vacunaDeCatalogo(producto) === null;

  const local = fleteLocal(envio.kilometros);
  const automatico = foraneo
    ? envio.tarifaSugerida
    : local.aplica
      ? local.monto
      : null;
  const montoFinal = montoFlete(envio);

  async function consultar() {
    if (!caja) return;
    setConsultando(true);
    setFallo(null);
    const r = await consultarFlete({
      origen: ORIGEN_ALMACEN,
      destino: envio.destino,
      vacuna: producto,
      piezas,
      porPaqueteria: true,
      caja: CLAVES_CAJA.find((k) => CAJAS_CALIFICADAS[k] === caja),
    });
    setConsultando(false);
    if (esFallo(r)) {
      setRespuesta(null);
      setFallo(r.error);
      setEnvio((e) => ({
        ...e,
        tarifaSugerida: null,
        servicioSugerido: null,
        leyendaVigencia: null,
      }));
      return;
    }
    setRespuesta(r);
    // La tarifa sugerida se guarda en el borrador: es la unica parte del
    // calculo que no se puede rehacer sola, porque vino de la paqueteria.
    setEnvio((e) => ({
      ...e,
      tarifaSugerida: r.sugerida?.precio ?? null,
      servicioSugerido: r.sugerida
        ? `${r.sugerida.servicio}, ${r.sugerida.textoEntrega.toLowerCase()}`
        : null,
      leyendaVigencia: r.leyendaVigencia,
    }));
  }

  return (
    <div className="space-y-5">
      {/* ------- Local o foráneo ------- */}
      <div className="flex flex-wrap gap-2">
        {MODOS_ENVIO.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setEnvio((e) => ({ ...e, modo: m }))}
            className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
              envio.modo === m
                ? 'border-brand-primary bg-brand-primary text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
            }`}
          >
            {ETIQUETA_MODO[m]}
          </button>
        ))}
      </div>

      {/* ------- Contenedor ------- */}
      {!conContenedor ? (
        <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-brand-dark">
            <Box className="h-4 w-4 text-brand-secondary" /> Sin contenedor
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Leucotec entrega en mano con su propia hielera y la recupera. No se le cobra caja al
            cliente. Sólo disponible en entregas locales: por paquetería el biológico viaja solo y
            la caja calificada es lo único que sostiene la cadena de frío.
          </p>
        </div>
      ) : (
      <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
        <p className="flex items-center gap-2 text-sm font-bold text-brand-dark">
          <Box className="h-4 w-4 text-brand-secondary" /> Contenedor
        </p>
        {caja ? (
          <p className="mt-2 text-sm text-slate-700">
            <strong>{caja.nombre}</strong> · {dinero(caja.precioVenta)} + IVA · {caja.largoCm} ×{' '}
            {caja.anchoCm} × {caja.altoCm} cm · {caja.pesoKg} kg
            <span className="block text-xs text-slate-500">
              Sostiene la cadena de frío {caja.horasCadenaFrio} horas. Se cobra al cliente como
              parte del envío.
            </span>
          </p>
        ) : (
          <p className="mt-2 text-xs text-amber-700">
            {sinCapacidad
              ? `Leucotec no tiene documentada la capacidad de "${producto}". Elige la caja a mano.`
              : 'Captura el producto y las piezas para saber qué caja le toca.'}
          </p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">Elegir a mano:</span>
          {CLAVES_CAJA.map((k) => {
            const c = CAJAS_CALIFICADAS[k];
            const prohibida = foraneo && !c.aptaParaPaqueteria;
            return (
              <button
                key={k}
                type="button"
                disabled={prohibida}
                title={
                  prohibida
                    ? `La ${c.nombre} no va por paquetería: sólo sostiene la cadena de frío ${c.horasCadenaFrio} horas.`
                    : undefined
                }
                onClick={() =>
                  setEnvio((e) => ({ ...e, cajaManual: e.cajaManual === k ? null : k }))
                }
                className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                  prohibida
                    ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-300'
                    : envio.cajaManual === k
                      ? 'border-brand-primary bg-brand-primary/10 text-brand-primary'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                {c.nombre}
              </button>
            );
          })}
          {envio.cajaManual && (
            <button
              type="button"
              onClick={() => setEnvio((e) => ({ ...e, cajaManual: null }))}
              className="text-xs text-slate-400 underline"
            >
              volver a la automática
            </button>
          )}
        </div>
      </div>
      )}

      {/* ------- Local: kilómetros ------- */}
      {!foraneo && (
        <div className="space-y-3">
          <Field
            verde
            type="number"
            label="Kilómetros al destino, sólo ida"
            value={envio.kilometros ?? 0}
            onChange={(v) => setEnvio((e) => ({ ...e, kilometros: v }))}
            min={0}
            suffix="km"
            hint={`${dinero(TARIFA_LOCAL_POR_KM)} por kilómetro con transporte propio. Pasando ${RADIO_LOCAL_KM} km el envío va por paquetería.`}
          />
          {envio.kilometros !== null && !local.aplica && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {local.motivo}
            </p>
          )}
          {local.aplica && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
              Envío local: <strong>{dinero(local.monto)}</strong>
              <span className="ml-1 text-xs">
                ({local.kilometros} km × {dinero(TARIFA_LOCAL_POR_KM)})
              </span>
            </p>
          )}
        </div>
      )}

      {/* ------- Foráneo: destino y consulta ------- */}
      {foraneo && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              verde
              type="text"
              label="Código postal del cliente"
              hint="Es lo único que la paquetería usa para calcular la tarifa."
              value={envio.destino.postalCode}
              onChange={(v) =>
                setEnvio((e) => ({ ...e, destino: { ...e.destino, postalCode: v } }))
              }
            />
            <Field
              verde
              type="text"
              label="Estado (opcional)"
              value={envio.destino.state}
              onChange={(v) => setEnvio((e) => ({ ...e, destino: { ...e.destino, state: v } }))}
            />
            <Field
              verde
              type="text"
              label="Ciudad o municipio (opcional)"
              value={envio.destino.city}
              onChange={(v) => setEnvio((e) => ({ ...e, destino: { ...e.destino, city: v } }))}
            />
            <Field
              verde
              type="text"
              label="Colonia (opcional)"
              value={envio.destino.district}
              onChange={(v) => setEnvio((e) => ({ ...e, destino: { ...e.destino, district: v } }))}
            />
          </div>

          {!origenConfigurado() ? (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Falta el domicilio del almacén de Leucotec, que es el origen de todo envío foráneo.
              Mientras tanto, captura el monto del envío a mano.
            </p>
          ) : (
            <button
              type="button"
              onClick={consultar}
              disabled={consultando || !caja || !envio.destino.postalCode}
              className="flex items-center gap-2 rounded-lg bg-brand-dark px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
            >
              {consultando ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Truck className="h-4 w-4" />
              )}
              {consultando ? 'Consultando paqueterías…' : 'Consultar paqueterías'}
            </button>
          )}

          {fallo && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {fallo}
            </p>
          )}

          {respuesta && (
            <div className="space-y-2">
              {respuesta.viables.length === 0 ? (
                <p className="rounded-lg bg-red-50 px-3 py-2.5 text-xs text-brand-primary">
                  Ninguna paquetería entrega dentro de las {respuesta.caja.horasCadenaFrio} horas
                  que sostiene la {respuesta.caja.nombre}. Este envío no se puede mandar así.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-100">
                  {respuesta.viables.map((o, i) => (
                    <li
                      key={`${o.servicio}-${o.precio}`}
                      className={`flex items-center gap-3 px-3 py-2.5 text-sm ${
                        i === 0 ? 'bg-emerald-50/70' : 'bg-white'
                      }`}
                    >
                      {i === 0 && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                      <span className="min-w-0 flex-1 truncate text-slate-700">{o.servicio}</span>
                      <span className="shrink-0 text-xs text-slate-500">{o.textoEntrega}</span>
                      <span className="shrink-0 font-bold tabular-nums">{dinero(o.precio)}</span>
                    </li>
                  ))}
                </ul>
              )}

              {respuesta.descartadas.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setVerDescartadas((v) => !v)}
                    className="text-xs font-semibold text-slate-500 underline"
                  >
                    {verDescartadas ? 'Ocultar' : 'Ver'} las {respuesta.descartadas.length} que no
                    se pueden usar
                  </button>
                  {verDescartadas && (
                    <ul className="mt-2 space-y-1.5">
                      {respuesta.descartadas.map((d) => (
                        <li
                          key={`${d.opcion.servicio}-${d.opcion.precio}`}
                          className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600"
                        >
                          <span className="font-semibold text-slate-700">
                            {dinero(d.opcion.precio)} · {d.opcion.servicio}
                          </span>
                          <span className="block text-slate-500">{d.motivo}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <p className="text-[11px] leading-snug text-slate-500">{respuesta.leyendaVigencia}</p>
            </div>
          )}
        </div>
      )}

      {/* ------- Captura manual: siempre disponible ------- */}
      <div className="rounded-xl border border-slate-100 bg-white p-4">
        <Field
          verde
          type="number"
          label="Monto del envío capturado a mano"
          value={envio.montoCapturado ?? 0}
          onChange={(v) => setEnvio((e) => ({ ...e, montoCapturado: v > 0 ? v : null }))}
          min={0}
          prefix="$"
          hint="Si el operador logístico te dio otro precio, escríbelo aquí: este monto manda sobre el automático. Déjalo en cero para usar el calculado."
        />
        {typeof envio.montoCapturado === 'number' && typeof automatico === 'number' && (
          <p className="mt-2 text-xs text-slate-500">
            El automático decía {dinero(automatico)}. Se va a usar el tuyo.
          </p>
        )}
      </div>

      {/* ------- Total del envío ------- */}
      <div className="rounded-xl bg-brand-dark px-4 py-3 text-white">
        <p className="text-[11px] uppercase tracking-widest text-white/60">
          {conContenedor ? 'Envío y contenedor' : 'Envío'}
        </p>
        <p className="mt-0.5 text-2xl font-extrabold tabular-nums">
          {montoFinal === null && !caja ? '—' : dinero((montoFinal ?? 0) + (caja?.precioVenta ?? 0))}
        </p>
        <p className="text-xs text-white/60">
          {/* Sin caja hay dos razones distintas y antes las dos decian lo
              mismo: el vendedor no sabia si no se cobra caja o si falta
              elegirla. */}
          {caja
            ? `${caja.nombre} ${dinero(caja.precioVenta)}`
            : conContenedor
              ? 'Falta elegir la caja'
              : 'Sin contenedor'}
          {montoFinal !== null ? ` + flete ${dinero(montoFinal)}` : ' · falta el flete'}
        </p>
      </div>
    </div>
  );
}
