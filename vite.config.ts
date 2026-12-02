import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Sirve las funciones de la carpeta api/ durante el desarrollo.
 *
 * En produccion las corre Vercel; el servidor de desarrollo de Vite no sabe
 * de ellas. Sin este puente, la consulta de flete falla en local y no hay
 * forma de probar la pantalla contra la paqueteria de verdad.
 *
 * El token se lee del archivo .env, que esta fuera del repositorio. Si no
 * existe, la funcion responde que falta configurarlo y el vendedor cotiza con
 * la celda manual, igual que en produccion.
 */
function apiEnDesarrollo(): Plugin {
  return {
    name: 'api-en-desarrollo',
    apply: 'serve',
    configureServer(servidor) {
      try {
        for (const linea of readFileSync('.env', 'utf8').split('\n')) {
          const par = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/)
          if (par && !process.env[par[1]]) process.env[par[1]] = par[2].trim()
        }
      } catch {
        /* sin .env: la funcion respondera que falta el token */
      }

      servidor.middlewares.use(async (peticion, respuesta, siguiente) => {
        const ruta = (peticion.url || '').split('?')[0]
        if (!ruta.startsWith('/api/')) return siguiente()

        try {
          const modulo = await servidor.ssrLoadModule(`.${ruta}.ts`)
          const manejador = modulo.default as (p: Request) => Promise<Response>

          const cuerpo: Buffer[] = []
          for await (const trozo of peticion) cuerpo.push(trozo as Buffer)

          const r = await manejador(
            new Request(`http://local${peticion.url}`, {
              method: peticion.method,
              headers: peticion.headers as Record<string, string>,
              body: cuerpo.length ? Buffer.concat(cuerpo) : undefined,
            }),
          )

          respuesta.statusCode = r.status
          r.headers.forEach((valor, clave) => respuesta.setHeader(clave, valor))
          respuesta.end(await r.text())
        } catch (fallo) {
          servidor.config.logger.error(`api ${ruta}: ${String(fallo)}`)
          respuesta.statusCode = 500
          respuesta.setHeader('Content-Type', 'application/json')
          respuesta.end(JSON.stringify({ error: 'La función del servidor falló en desarrollo.' }))
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), apiEnDesarrollo()],
  build: {
    // Compatibilidad con navegadores/celulares antiguos (Android viejos, etc.)
    target: 'es2015',
  },
})
