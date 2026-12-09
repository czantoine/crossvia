import { describe, expect, it } from 'vitest'
import {
  normalizedMonthlyAmount,
  parseFinanceAmount,
  parseFinanceFrequency,
  projectMemberSalaryTotal,
  projectNoteIds,
  projectTotal,
} from './projectUtils'
import type { Project } from './types'

describe('project finance utilities', () => {
  it('parses French and English finance amounts', () => {
    expect(parseFinanceAmount('1 250,50')).toBe(1250.5)
    expect(parseFinanceAmount('1,250.50')).toBe(1250.5)
  })

  it('normalizes recurrence frequencies', () => {
    expect(parseFinanceFrequency('mensuel')).toBe('monthly')
    expect(parseFinanceFrequency('annual')).toBe('annual')
    expect(parseFinanceFrequency('once')).toBe('one-time')
    expect(parseFinanceFrequency('unknown')).toBeNull()
  })

  it('calculates annual and monthly project totals', () => {
    expect(normalizedMonthlyAmount(1200, 'annual')).toBe(100)
    expect(projectTotal([
      { id: 'a', label: 'Expense', amount: 100, kind: 'expense', frequency: 'monthly' },
      { id: 'b', label: 'Revenue', amount: 500, kind: 'revenue', frequency: 'one-time' },
    ], 'expense')).toBe(1200)
  })

  it('merges project source note ids', () => {
    expect(projectNoteIds({ noteIds: ['a', 'b'], sourceNoteId: 'a' } as Project)).toEqual(['a', 'b'])
  })

  it('calculates member annual salary', () => {
    const project = {
      id: 'project-a',
      name: 'Project A',
      description: '',
      status: 'planning',
      members: ['A'],
      memberDetails: [{ role: '', salaryAmount: 5000, salaryFrequency: 'monthly', bonusAmount: 0, bonusMonth: '', noteIds: [], color: 'blue' }],
      entries: [],
      tasks: [],
    } as Project
    expect(projectMemberSalaryTotal(project)).toBe(60000)
  })
})
