import { createTheme, type MantineColorsTuple } from '@mantine/core'

const ledger: MantineColorsTuple = [
  '#eef6f0',
  '#dcebe0',
  '#b9d8c3',
  '#93c3a3',
  '#6fae86',
  '#4f9a6c',
  '#358558',
  '#1f6f47',
  '#175a39',
  '#0f452b',
]

export const theme = createTheme({
  primaryColor: 'ledger',
  primaryShade: 7,
  colors: { ledger },
  fontFamily: "'Atkinson Hyperlegible Next Variable', system-ui, sans-serif",
  headings: { fontWeight: '650' },
  defaultRadius: 'sm',
})
