import { Loader, Stack, Text, Title } from '@mantine/core'
import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ErrorMessage } from '../components/ErrorMessage.tsx'
import { formatDate } from '../dates.ts'
import { formatTotal } from '../money.ts'
import { countMonths, countPeople } from '../numbers.ts'
import { useCost, useFairPay, useNoRaise } from '../queries.ts'

export function Overview() {
  return (
    <Stack gap="xl">
      <Title order={1}>Overview</Title>
      <Answer
        question="Is our pay fair?"
        to="/fair-pay"
        query={useFairPay()}
        headline={(data) => countPeople(data.flagged.length)}
        detail={(data) =>
          `paid more than ${data.limitPercent}% above or below the middle salary for the same role, level and country. ${countPeople(data.notCompared)} not compared, because their group is too small.`
        }
      />
      <Answer
        question="What do we pay in total?"
        to="/cost"
        query={useCost()}
        headline={(data) => formatTotal(data.totalMinor, data.currency)}
        detail={(data) =>
          `for all salaries in one year, converted with fixed rates from ${formatDate(data.asOf)}.`
        }
      />
      <Answer
        question="Who has waited too long for a raise?"
        to="/no-raise"
        query={useNoRaise()}
        headline={(data) => countPeople(data.people.length)}
        detail={(data) => `without a raise for ${countMonths(data.months)} or more.`}
      />
    </Stack>
  )
}

type AnswerProps<Data> = {
  question: string
  to: string
  query: UseQueryResult<Data>
  headline: (data: Data) => ReactNode
  detail: (data: Data) => string
}

function Answer<Data>({ question, to, query, headline, detail }: AnswerProps<Data>) {
  const { data, error } = query
  return (
    <section className="answer">
      <Title order={2} fz="lg">
        <Link to={to}>{question}</Link>
      </Title>
      {error && <ErrorMessage error={error} />}
      {!data && !error && <Loader size="sm" aria-label="Loading" />}
      {data && (
        <>
          <Text fz={28} fw={650} lh={1.3}>
            {headline(data)}
          </Text>
          <Text maw="42rem">{detail(data)}</Text>
        </>
      )}
    </section>
  )
}
