import type { Database } from 'better-sqlite3'
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify'
import { ZodError, z } from 'zod'
import { type AuthOptions, addAuth } from './routes/auth.ts'

type AppOptions = AuthOptions & { db: Database; logger?: boolean }

/** Builds the API without opening a port, so tests can call it directly. */
export function buildApp({ db, logger = false, ...auth }: AppOptions): FastifyInstance {
  const app = Fastify({ logger })

  app.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: 'Not found' }))

  app.setErrorHandler<FastifyError | ZodError>((error, request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({ error: z.prettifyError(error) })
    }
    const status = error.statusCode ?? 500
    if (status < 500) return reply.code(status).send({ error: error.message })
    request.log.error(error)
    return reply.code(500).send({ error: 'Something went wrong. Please try again.' })
  })

  addAuth(app, auth)

  app.get('/api/health', { config: { public: true } }, (request, reply) => {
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
