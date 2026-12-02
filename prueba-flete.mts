// ---------------------------------------------------------------------------
// Comprobacion manual contra la paqueteria de verdad.
//
// Las pruebas automaticas corren contra respuestas guardadas y no tocan la
// red. Este script si: sirve para confirmar que el token sigue vivo y que la
// paqueteria no cambio su formato. Lee el token del archivo .env, que no esta
// en el repositorio.
//
//   npx vite-node prueba-flete.mts
//
// Solo consulta precios. No genera guias ni mueve saldo.
// ---------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
for (const l of readFileSync('.env', 'utf8').split('\n')) {
  const m = l.match(/^([A-Z_]+)=(.*)$/);
  if (m) process.env[m[1]] = m[2].trim();
}
const { default: handler } = await import('./api/flete.ts');

const cuerpo = {
  origen: { postalCode: '06600', state: 'CMX', city: 'Cuauhtemoc', district: 'Juarez', street: 'Reforma', number: '1' },
  destino: { postalCode: '97000', state: 'YUC', city: 'Merida', district: 'Centro', street: 'Calle 60', number: '1' },
  vacuna: 'Gardasil 9',
  piezas: 20,
  porPaqueteria: true,
};
const r = await handler(new Request('http://local/api/flete', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo),
}));
const d = await r.json();
console.log('HTTP', r.status);
console.log('CONSULTADO:', d.consultadoEnTexto);
console.log('LEYENDA:', d.leyendaVigencia);
if (d.error) console.log('ERROR:', d.error);
console.log('CAJA ELEGIDA:', d.caja?.nombre, '| venta $' + d.caja?.precioVenta, '|', d.caja?.horasCadenaFrio + 'h |', d.caja?.pesoKg + 'kg', d.caja?.medidasCm?.join('x'));
console.log('SUGERIDA:', d.sugerida && (d.sugerida.servicio + ' $' + d.sugerida.precio + ' ' + d.sugerida.textoEntrega + ' (' + d.sugerida.horasEstimadas + 'h)'));
console.log('VIABLES:');
for (const o of d.viables ?? []) console.log('   $' + String(o.precio).padStart(8), o.horasEstimadas + 'h', o.servicio, o.recoleccionADomicilio ? '' : '(a sucursal)');
console.log('DESCARTADAS:');
for (const x of d.descartadas ?? []) console.log('   $' + String(x.opcion.precio).padStart(8), x.opcion.servicio, '->', x.motivo);
console.log('SIN RESPUESTA:', JSON.stringify(d.sinRespuesta));
