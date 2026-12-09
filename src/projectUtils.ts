import type { Entry, MemberDetails, Project } from './types'
import { noteColorOptions } from './utils'

export function projectTotal(entries: Entry[], kind: Entry['kind']) {
  return entries
    .filter((entry) => entry.kind === kind)
    .reduce((total, entry) => total + entry.amount * (entry.frequency === 'monthly' ? 12 : 1), 0)
}

export function normalizedMonthlyAmount(amount: number, frequency?: Entry['frequency']) {
  if (frequency === 'monthly') return amount
  if (frequency === 'annual') return amount / 12
  return 0
}

export function parseFinanceAmount(value: string) {
  const amountText = value.trim().replace(/\s/g, '')
  const normalizedAmount = amountText.includes(',') && amountText.includes('.')
    ? amountText.lastIndexOf(',') > amountText.lastIndexOf('.')
      ? amountText.replace(/\./g, '').replace(',', '.')
      : amountText.replace(/,/g, '')
    : amountText.replace(',', '.')
  return Number(normalizedAmount)
}

export function parseFinanceFrequency(value: string): Entry['frequency'] | null {
  const frequency = value.trim().toLocaleLowerCase()
  if (['monthly', 'mensuel', 'mensuelle'].includes(frequency)) return 'monthly'
  if (['annual', 'annuel', 'annuelle', 'yearly'].includes(frequency)) return 'annual'
  if (['one-time', 'one time', 'once', 'ponctuel', 'ponctuelle', 'unique'].includes(frequency)) return 'one-time'
  return null
}

export function defaultMemberDetails(index: number): MemberDetails {
  return {
    role: index === 0 ? 'Project lead' : 'Contributor',
    salaryAmount: 0,
    salaryFrequency: 'annual',
    bonusAmount: 0,
    bonusMonth: '',
    noteIds: [],
    color: noteColorOptions[index % noteColorOptions.length].value,
  }
}

export function projectMemberDetails(project: Project, index: number): MemberDetails {
  return { ...defaultMemberDetails(index), ...(project.memberDetails?.[index] ?? {}) }
}

export function normalizeProject(project: Project): Project {
  const members = Array.isArray(project.members) ? project.members : []
  return {
    ...project,
    members,
    investments: Array.isArray(project.investments)
      ? project.investments.filter((investment) => investment
        && typeof investment.id === 'string'
        && typeof investment.label === 'string'
        && Number.isFinite(investment.amount)
        && investment.amount > 0
        && Number.isInteger(investment.usefulLifeMonths)
        && investment.usefulLifeMonths > 0
        && /^\d{4}-(0[1-9]|1[0-2])$/.test(investment.startMonth))
      : [],
    liabilities: Array.isArray(project.liabilities)
      ? project.liabilities.filter((liability) => liability
        && typeof liability.id === 'string'
        && typeof liability.label === 'string'
        && Number.isFinite(liability.balance)
        && liability.balance > 0
        && Number.isFinite(liability.monthlyPayment)
        && liability.monthlyPayment >= 0)
      : [],
    memberDetails: members.map((_, index) => {
      const details = project.memberDetails?.[index]
      const bonusMonth = typeof details?.bonusMonth === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(details.bonusMonth)
        ? details.bonusMonth
        : ''
      const bonusAmount = bonusMonth && typeof details?.bonusAmount === 'number'
        && Number.isFinite(details.bonusAmount) && details.bonusAmount >= 0
        ? details.bonusAmount
        : 0
      return {
        ...defaultMemberDetails(index),
        ...details,
        bonusAmount,
        bonusMonth,
        noteIds: Array.isArray(details?.noteIds) ? details.noteIds : [],
      }
    }),
  }
}

export function monthOffset(startMonth: string, targetMonth: string) {
  const [startYear, startNumber] = startMonth.split('-').map(Number)
  const [targetYear, targetNumber] = targetMonth.split('-').map(Number)
  if (!startYear || !startNumber || !targetYear || !targetNumber) return -1
  return (targetYear - startYear) * 12 + targetNumber - startNumber
}

export function monthKeyOffset(offset: number) {
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() + offset)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function projectMemberSalaryTotal(project: Project) {
  return project.members.reduce((total, _member, index) => {
    const details = projectMemberDetails(project, index)
    const bonusOffset = details.bonusMonth ? monthOffset(monthKeyOffset(0), details.bonusMonth) : -1
    const projectedBonus = bonusOffset >= 0 && bonusOffset < 12 ? details.bonusAmount : 0
    return total + details.salaryAmount * (details.salaryFrequency === 'monthly' ? 12 : 1) + projectedBonus
  }, 0)
}

export function projectNoteIds(project: Project) {
  return Array.from(new Set([...(project.noteIds ?? []), ...(project.sourceNoteId ? [project.sourceNoteId] : [])]))
}
