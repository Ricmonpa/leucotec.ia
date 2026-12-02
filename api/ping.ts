// Funcion minima, sin importar nada. Existe para distinguir dos fallas que se
// ven iguales desde afuera: que el runtime no arranque la funcion, o que no
// encuentre los archivos que la funcion importa.
export default function handler(
  _peticion: unknown,
  respuesta: { statusCode: number; setHeader(n: string, v: string): void; end(c: string): void },
): void {
  respuesta.statusCode = 200;
  respuesta.setHeader('Content-Type', 'application/json');
  respuesta.end(JSON.stringify({ ok: true, node: process.version }));
}
