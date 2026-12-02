// Funcion minima, sin importar nada.
//
// Existe para distinguir dos fallas que desde afuera se ven iguales: que el
// runtime no arranque las funciones, o que no encuentre los archivos que una
// funcion importa. El 2 de diciembre de 2026 fue justo lo que hizo falta: la
// funcion de flete moria con FUNCION_INVOCATION_FAILED, que no dice cual era
// el archivo, y esta respondia 200. Se queda por si vuelve a pasar.
export default function handler(
  _peticion: unknown,
  respuesta: { statusCode: number; setHeader(n: string, v: string): void; end(c: string): void },
): void {
  respuesta.statusCode = 200;
  respuesta.setHeader('Content-Type', 'application/json');
  respuesta.end(JSON.stringify({ ok: true }));
}
