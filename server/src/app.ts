import type { Database } from 'better-sqlite3'
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify'
import { ZodError } from 'zod'
import { type AuthOptions, addAuth } from './routes/auth.ts'
import { addEmployeeRoutes } from './routes/employees.ts'
import { addInsightRoutes } from './routes/insights.ts'

type AppOptions = AuthOptions & { db: Database; logger?: boolean; maxRequestMs?: number }

/** Builds the API without opening a port, so tests can call it directly. */
export function buildApp({
  db,
  logger = false,
  maxRequestMs = 10_000,
  ...auth
}: AppOptions): FastifyInstance {
  const app = Fastify({
    logger,
    bodyLimit: 16 * 1024,
    requestTimeout: maxRequestMs,
    // Without these two, Node gives a slow body 60 seconds and looks only every 30 seconds.
    http: { headersTimeout: maxRequestMs, connectionsCheckingInterval: maxRequestMs / 10 },
  })
  // Each open connection needs memory. 16,000 of them fill the 512 MB that the container gets.
  app.server.maxConnections = 5_000

  // Salaries must not stay in a browser or in Vercel's cache.
  app.addHook('onRequest', async (_request, reply) => {
    reply.header('cache-control', 'no-store')
  })

  app.setNotFoundHandler((_request, reply) => reply.code(404).send({ error: 'Not found' }))

  app.setErrorHandler<FastifyError | ZodError>((error, request, reply) => {
    if (error instanceof ZodError) {
      const problems = error.issues.map(({ path, message }) => [...path, message].join(': '))
      return reply.code(400).send({ error: problems.join('. ') })
    }
    const status = error.statusCode ?? 500
    if (status < 500) return reply.code(status).send({ error: error.message })
    request.log.error(error)
    return reply.code(500).send({ error: 'Something went wrong. Please try again.' })
  })

  addAuth(app, auth)
  addEmployeeRoutes(app, db)
  addInsightRoutes(app, db)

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
