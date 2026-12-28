import type { Database } from 'better-sqlite3'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { UserError } from '../errors.ts'
import { LEVELS, ROLES_BY_DEPARTMENT } from '../lists.ts'
import {
  buildTimeline,
  checkCorrection,
  checkLeavingDate,
  checkRaise,
  currentSalary,
} from '../rules/timeline.ts'
import {
  createEmployee,
  getCountries,
  getEmployee,
  listEmployees,
  updateEmployee,
} from '../store/employees.ts'
import { addEntry, getEntries, getEntry } from '../store/salary-entries.ts'
import { today } from '../today.ts'

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .regex(/[\p{L}\p{N}]/u, 'Write at least one letter or number')
const day = z.iso
  .date()
  .refine((date) => date >= '1950-01-01' && date <= '2100-12-31', 'Choose a date from 1950 to 2100')
// The limit keeps the sum of 10,000 salaries exact.
const amountMinor = z.number().int().positive().max(100_000_000_000)

const details = {
  name: text(100),
  department: z.enum(Object.keys(ROLES_BY_DEPARTMENT) as (keyof typeof ROLES_BY_DEPARTMENT)[]),
  role: text(100),
  level: z.enum(LEVELS),
}
const newEmployee = z.strictObject({
  ...details,
  countryCode: z.string(),
  amountMinor,
  joinedOn: day,
})
const employeeChanges = z.strictObject({ ...details, leftOn: day.nullable() }).partial()
const salaryChange = z.strictObject({ amountMinor, effectiveOn: day, reason: text(200) })

const idParam = z.object({ id: z.coerce.number().int().positive() })
const listQuery = z.object({
  search: z.string().trim().max(100).optional(),
  country: z.string().optional(),
  department: z.string().optional(),
  role: z.string().optional(),
  level: z.string().optional(),
  showLeft: z.stringbool({ truthy: ['true'], falsy: ['false'] }).default(false),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
})

export function addEmployeeRoutes(app: FastifyInstance, db: Database): void {
  app.get('/api/lists', () => ({
    countries: getCountries(db),
    rolesByDepartment: ROLES_BY_DEPARTMENT,
    levels: LEVELS,
  }))

  app.get('/api/employees', (request) => listEmployees(db, listQuery.parse(request.query), today()))

  app.post('/api/employees', (request, reply) => {
    const input = newEmployee.parse(request.body)
    if (!getCountries(db).some((country) => country.code === input.countryCode)) {
      throw new UserError(400, 'countryCode: This country is not in the list')
    }
    checkRole(input.department, input.role)
    return reply.code(201).send(describe(db, createEmployee(db, input)))
  })

  app.get('/api/employees/:id', (request) => describe(db, idParam.parse(request.params).id))

  app.patch('/api/employees/:id', (request) => {
    const { id } = idParam.parse(request.params)
    const changes = employeeChanges.parse(request.body)
    const { employee, timeline } = load(db, id)

    checkRole(changes.department ?? employee.department, changes.role ?? employee.role)
    if (changes.leftOn) refuseIf(checkLeavingDate(timeline, changes.leftOn))

    updateEmployee(db, id, changes)
    return describe(db, id)
  })

  app.post('/api/employees/:id/raises', (request, reply) => {
    const { id } = idParam.parse(request.params)
    const raise = salaryChange.parse(request.body)
    const { employee, timeline } = load(db, id)

    refuseIf(checkRaise(timeline, raise, employee.leftOn))

    addEntry(db, { ...raise, employeeId: id, kind: 'raise', correctsId: null })
    return reply.code(201).send(describe(db, id))
  })

  app.post('/api/salary-entries/:id/correction', (request, reply) => {
    const { id: entryId } = idParam.parse(request.params)
    const fix = salaryChange.parse(request.body)
    const entry = getEntry(db, entryId)
    if (!entry) throw new UserError(404, 'This salary entry does not exist.')
    const { employee, timeline } = load(db, entry.employeeId)

    refuseIf(checkCorrection(timeline, { ...fix, entryId }, employee.leftOn))

    addEntry(db, { ...fix, employeeId: employee.id, kind: 'correction', correctsId: entryId })
    return reply.code(201).send(describe(db, employee.id))
  })
}

function load(db: Database, id: number) {
  const employee = getEmployee(db, id)
  if (!employee) throw new UserError(404, 'This employee does not exist.')
  return { employee, timeline: buildTimeline(getEntries(db, id)) }
}

/** The answer for the employee page. "today" tells the page which raises have started. */
function describe(db: Database, id: number) {
  const { employee, timeline } = load(db, id)
  const date = today()
  return {
    ...employee,
    joinedOn: timeline[0]?.effectiveOn,
    today: date,
    currentSalary: currentSalary(timeline, date, employee.leftOn) ?? null,
    history: timeline,
  }
}

function checkRole(department: string, role: string): void {
  const roles: readonly string[] =
    ROLES_BY_DEPARTMENT[department as keyof typeof ROLES_BY_DEPARTMENT] ?? []
  if (!roles.includes(role)) {
    throw new UserError(400, `role: ${role} is not a role in ${department}`)
  }
}

function refuseIf(problem: string | null): void {
  if (problem) throw new UserError(409, problem)
}
