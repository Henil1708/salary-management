import type { Database } from 'better-sqlite3'
import Fastify, { type FastifyInstance } from 'fastify'

type AppOptions = { db: Database; logger?: boolean }

/** Builds the API without opening a port, so tests can call it directly. */
export function buildApp({ db, logger = false }: AppOptions): FastifyInstance {
  const app = Fastify({ logger })

  app.get('/api/health', (request, reply) => {
    try {
      db.prepare('SELECT 1').get()
      return reply.send({ status: 'ok' })
    } catch (error) {
      request.log.error(error)
      return reply.code(503).send({ error: 'The database is not available' })
    }
  })

  return app
}
