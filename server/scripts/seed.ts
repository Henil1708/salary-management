import type { Database } from 'better-sqlite3'
import { type LEVELS, ROLES_BY_DEPARTMENT } from '../src/lists.ts'
import { addMonths } from '../src/rules/dates.ts'
import { createTables, openDb } from '../src/store/db.ts'
import { createEmployee, updateEmployee } from '../src/store/employees.ts'
import { addEntry } from '../src/store/salary-entries.ts'

const EMPLOYED = 10_000
const LEFT = 200

/**
 * All dates are built around this day, so every run gives the same data.
 * Move it when it is more than a few months old. Otherwise most people wait too long for a raise.
 */
export const SEED_DAY = '2026-12-28'

/** Invented people to look up in the demo. No other person has these names. */
export const DEMO = {
  paidTooLittle: 'Meera Kulkarni',
  paidTooMuch: 'Thomas Lindner',
  longestWait: 'Carla Mendonça',
  cancelledRaise: 'Emily Hartwell',
  correctedMistake: 'Asha Venkatesan',
  plannedRaise: 'Kenji Moriyama',
  left: 'Oliver Pemberton',
}

// perUsd turns the dollar salaries below into round local ones. It is not an exchange rate for HR.
const COUNTRIES = {
  IN: { weight: 40, perUsd: 28, step: 1_000, minor: 100 },
  US: { weight: 20, perUsd: 1, step: 100, minor: 100 },
  DE: { weight: 15, perUsd: 0.7, step: 100, minor: 100 },
  GB: { weight: 12, perUsd: 0.65, step: 100, minor: 100 },
  JP: { weight: 7, perUsd: 95, step: 10_000, minor: 1 },
  BR: { weight: 6, perUsd: 2, step: 100, minor: 100 },
}
type CountryCode = keyof typeof COUNTRIES

const NAMES: Record<CountryCode, { first: string[]; last: string[] }> = {
  IN: {
    first:
      'Aarav Aditi Ananya Arjun Deepa Diya Farhan Gauri Ishaan Kavya Manish Neha Nikhil Pooja Rahul Riya Rohan Sneha Tara Vikram'.split(
        ' ',
      ),
    last: 'Agarwal Banerjee Bhat Bose Chauhan Chopra Das Desai Fernandes Ghosh Gupta Iyer Jain Joshi Kapoor Khanna Malhotra Mehra Menon Mishra Nair Naidu Patel Pillai Rao Reddy Saxena Shah Singh Verma'.split(
      ' ',
    ),
  },
  US: {
    first:
      'Aaron Ashley Brandon Chloe David Elena Emma Ethan Grace Jacob Kayla Logan Madison Marcus Michael Natalie Noah Olivia Sofia Tyler'.split(
        ' ',
      ),
    last: "Adams Allen Anderson Baker Brown Campbell Carter Clark Collins Cooper Davis Edwards Foster Garcia Hall Hernandez Johnson Lee Lopez Martinez Miller Mitchell Moore Nguyen O'Connor Phillips Rivera Smith Thompson Wilson".split(
      ' ',
    ),
  },
  DE: {
    first:
      'Anna Ben Clara Emil Felix Finn Greta Hannah Ida Jonas Jürgen Lena Lukas Marie Max Mia Moritz Paul Sophie Till'.split(
        ' ',
      ),
    last: 'Bauer Becker Braun Fischer Frank Hartmann Hoffmann Huber Kaiser Keller Klein Koch Krause Krüger Lang Lehmann Maier Müller Neumann Peters Richter Schäfer Schmidt Schulz Schwarz Vogel Wagner Weber Wolf Zimmermann'.split(
      ' ',
    ),
  },
  GB: {
    first:
      'Alfie Amelia Archie Callum Charlotte Eleanor Freya George Harry Imogen Isla Jack James Lily Megan Poppy Rhys Rosie Thomas William'.split(
        ' ',
      ),
    last: "Bailey Bennett Clarke Cook Cox Davies Evans Fraser Graham Green Griffiths Harris Hughes Jones Khan Lloyd MacDonald Morgan Murray O'Brien Palmer Price Roberts Shaw Stewart Taylor Walker Watson Wood Wright".split(
      ' ',
    ),
  },
  JP: {
    first:
      'Aiko Akira Asuka Daiki Emi Haruto Hina Hiroshi Kaito Mei Miyu Naoki Ren Riku Sakura Sota Takumi Yui Yuki Yuto'.split(
        ' ',
      ),
    last: 'Abe Endo Fujita Goto Hasegawa Hayashi Ikeda Inoue Ishikawa Ito Kato Kimura Kobayashi Maeda Matsumoto Mori Nakamura Ogawa Okada Saito Sasaki Sato Shimizu Suzuki Takahashi Tanaka Watanabe Yamada Yamamoto Yoshida'.split(
      ' ',
    ),
  },
  BR: {
    first:
      'Ana Antônio Beatriz Bruno Camila Daniel Fernanda Gabriel Helena Isabela João José Juliana Larissa Lucas Mariana Pedro Rafael Thiago Vitória'.split(
        ' ',
      ),
    last: 'Almeida Alves Araújo Barbosa Barros Cardoso Carvalho Castro Correia Costa Dias Fernandes Ferreira Freitas Gomes Gonçalves Lima Lopes Martins Moreira Nascimento Oliveira Pereira Ribeiro Rocha Rodrigues Santos Silva Souza Teixeira'.split(
      ' ',
    ),
  },
}

const LEVEL_PAY = { Junior: 0.7, Mid: 1, Senior: 1.35, Lead: 1.7 }
const LEVEL_WEIGHTS = { Junior: 30, Mid: 40, Senior: 22, Lead: 8 }
const DEPARTMENT_WEIGHTS = {
  Engineering: 35,
  Product: 10,
  Sales: 18,
  Marketing: 9,
  'Customer Support': 15,
  Finance: 8,
  'Human Resources': 5,
}
const ROLE_PAY_USD = {
  'Software Engineer': 115_000,
  'QA Engineer': 90_000,
  'DevOps Engineer': 120_000,
  'Product Manager': 125_000,
  'Product Designer': 105_000,
  'Account Executive': 85_000,
  'Sales Manager': 110_000,
  'Marketing Specialist': 75_000,
  'Content Writer': 65_000,
  'Support Specialist': 66_000,
  'Support Manager': 80_000,
  Accountant: 78_000,
  'Financial Analyst': 88_000,
  'HR Specialist': 70_000,
  Recruiter: 68_000,
}
type Role = keyof typeof ROLE_PAY_USD
type Level = (typeof LEVELS)[number]

type Person = {
  name: string
  country: CountryCode
  department: keyof typeof ROLES_BY_DEPARTMENT
  role: Role
  level: Level
  /** 1 is the usual pay for this role, level and country. */
  pay: number
  /** Months before the seed day, oldest first. The first one is the joining date. */
  monthsAgo: number[]
  day: number
}

/** Small seeded random generator (mulberry32), because Math.random cannot repeat itself. */
function createRandom(state: number) {
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
  return {
    between: (min: number, max: number) => min + next() * (max - min),
    whole: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    chance: (percent: number) => next() * 100 < percent,
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T,
    weighted: <K extends string>(weights: Record<K, number>): K => {
      const entries = Object.entries(weights) as [K, number][]
      let rest = next() * entries.reduce((sum, [, weight]) => sum + weight, 0)
      for (const [key, weight] of entries) {
        rest -= weight
        if (rest < 0) return key
      }
      throw new Error('There is nothing to pick from')
    },
  }
}
type Random = ReturnType<typeof createRandom>

const COUNTRY_WEIGHTS = Object.fromEntries(
  Object.entries(COUNTRIES).map(([code, { weight }]) => [code, weight]),
) as Record<CountryCode, number>

function randomPerson(random: Random): Person {
  const country = random.weighted(COUNTRY_WEIGHTS)
  const department = random.weighted(DEPARTMENT_WEIGHTS)

  // Most people had a raise in the last 14 months. About 4 in 100 waited much longer.
  const monthsAgo = [random.chance(4) ? random.whole(19, 40) : random.whole(1, 14)]
  for (let raises = random.whole(0, 5); raises > 0; raises--) {
    monthsAgo.unshift((monthsAgo[0] ?? 0) + random.whole(11, 14))
  }

  return {
    name: `${random.pick(NAMES[country].first)} ${random.pick(NAMES[country].last)}`,
    country,
    department,
    role: random.pick(ROLES_BY_DEPARTMENT[department]),
    level: random.weighted(LEVEL_WEIGHTS),
    // About 1 in 100 is paid well outside the usual range.
    pay: random.chance(1) ? random.pick([0.7, 0.75, 1.3, 1.4]) : random.between(0.9, 1.1),
    monthsAgo,
    day: random.whole(1, 28),
  }
}

/** Saves a person with the whole salary history and returns the ids and the newest salary. */
function save(db: Database, person: Person) {
  const { perUsd, step, minor } = COUNTRIES[person.country]
  const local = ROLE_PAY_USD[person.role] * LEVEL_PAY[person.level] * person.pay * perUsd
  const raises = person.monthsAgo.length - 1
  // Every raise was 6%, so older salaries are smaller.
  const amount = (raisesLater: number) =>
    Math.round(local / 1.06 ** raisesLater / step) * step * minor
  const date = (months: number) =>
    addMonths(`${SEED_DAY.slice(0, 8)}${String(person.day).padStart(2, '0')}`, -months)

  const employeeId = createEmployee(db, {
    name: person.name,
    countryCode: person.country,
    department: person.department,
    role: person.role,
    level: person.level,
    amountMinor: amount(raises),
    joinedOn: date(person.monthsAgo[0] ?? 0),
  })
  let entryId = 0
  person.monthsAgo.slice(1).forEach((months, index) => {
    entryId = addEntry(db, {
      employeeId,
      kind: 'raise',
      amountMinor: amount(raises - index - 1),
      effectiveOn: date(months),
      reason: 'Yearly review',
      correctsId: null,
    })
  })
  return { employeeId, entryId, amountMinor: amount(0), date }
}

/** One known person for each thing worth showing. Returns how many are employed. */
function saveDemoPeople(db: Database): number {
  const engineer = {
    department: 'Engineering',
    role: 'Software Engineer',
    level: 'Mid',
    pay: 1,
    day: 1,
  } as const

  save(db, { ...engineer, name: DEMO.paidTooLittle, country: 'IN', pay: 0.6, monthsAgo: [30, 8] })
  save(db, { ...engineer, name: DEMO.paidTooMuch, country: 'DE', pay: 1.4, monthsAgo: [30, 8] })
  save(db, { ...engineer, name: DEMO.longestWait, country: 'BR', monthsAgo: [70] })

  const cancelled = save(db, {
    ...engineer,
    name: DEMO.cancelledRaise,
    country: 'GB',
    monthsAgo: [26],
  })
  const wrongRaise = addEntry(db, {
    employeeId: cancelled.employeeId,
    kind: 'raise',
    amountMinor: cancelled.amountMinor + 5_000_00,
    effectiveOn: cancelled.date(3),
    reason: 'Yearly review',
    correctsId: null,
  })
  addEntry(db, {
    employeeId: cancelled.employeeId,
    kind: 'correction',
    amountMinor: cancelled.amountMinor,
    effectiveOn: cancelled.date(3),
    reason: 'Raise was for another person',
    correctsId: wrongRaise,
  })

  const mistake = save(db, {
    ...engineer,
    name: DEMO.correctedMistake,
    country: 'IN',
    monthsAgo: [28, 5],
  })
  addEntry(db, {
    employeeId: mistake.employeeId,
    kind: 'correction',
    amountMinor: mistake.amountMinor + 50_000_00,
    effectiveOn: mistake.date(5),
    reason: 'Typing mistake in the amount',
    correctsId: mistake.entryId,
  })

  const planned = save(db, {
    ...engineer,
    name: DEMO.plannedRaise,
    country: 'JP',
    monthsAgo: [25, 11],
  })
  addEntry(db, {
    employeeId: planned.employeeId,
    kind: 'raise',
    amountMinor: planned.amountMinor + 500_000,
    effectiveOn: '2027-04-01',
    reason: 'Yearly review',
    correctsId: null,
  })

  const left = save(db, { ...engineer, name: DEMO.left, country: 'GB', monthsAgo: [40, 27, 14] })
  updateEmployee(db, left.employeeId, { leftOn: '2026-09-30' })
  return 6
}

export function seed(db: Database): void {
  if (db.prepare('SELECT 1 FROM employees').get()) {
    throw new Error('This database already has employees. Use --reset to delete them first.')
  }
  const random = createRandom(1708)
  db.transaction(() => {
    const employed = saveDemoPeople(db)
    for (let i = employed; i < EMPLOYED; i++) save(db, randomPerson(random))
    for (let i = 1; i < LEFT; i++) {
      const person = randomPerson(random)
      const gone = random.whole(0, 23)
      // The last raise is at least a month before leaving, so nobody leaves before it.
      const monthsAgo = person.monthsAgo.map((months) => months + gone)
      const { employeeId } = save(db, { ...person, monthsAgo })
      updateEmployee(db, employeeId, {
        leftOn: addMonths(`2026-12-${String(random.whole(1, 27)).padStart(2, '0')}`, -gone),
      })
    }
  })()
}

/** Replaces everything with fresh data. If it fails halfway, the old data stays. */
export function reset(db: Database, fill = seed): void {
  db.transaction(() => {
    // Dropping the tables is the only way, because salary entries cannot be deleted.
    db.exec('DROP TABLE salary_entries; DROP TABLE employees; DROP TABLE settings;')
    createTables(db)
    fill(db)
  })()
}

if (import.meta.main) {
  const path = process.env.DATABASE_PATH ?? 'salary.db'
  const db = openDb(path)
  try {
    if (process.argv.includes('--reset')) reset(db)
    else seed(db)
    console.log(`Saved ${EMPLOYED} employees and ${LEFT} who left in ${path}`)
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  } finally {
    db.close()
  }
}
