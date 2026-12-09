export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

export function validateCalendarEvents(events) {
  if (!Array.isArray(events) || events.length > 5000) {
    throw Object.assign(new Error('Invalid calendar events.'), { status: 400 })
  }
  const ids = new Set()
  return events.map((event) => {
    if (!event || typeof event.id !== 'string' || !/^[-a-zA-Z0-9]{1,128}$/.test(event.id)
      || typeof event.title !== 'string' || !event.title.trim() || event.title.length > 180
      || !isValidIsoDate(event.date)
      || (event.endDate !== undefined && (!isValidIsoDate(event.endDate) || event.endDate < event.date))
      || typeof event.startTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(event.startTime)
      || typeof event.endTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(event.endTime)
      || event.endTime <= event.startTime
      || typeof event.timeZone !== 'string' || event.timeZone.length > 100
      || !['none', 'daily', 'weekly', 'monthly', 'yearly'].includes(event.recurrence)
      || ids.has(event.id)) {
      throw Object.assign(new Error('Invalid calendar event.'), { status: 400 })
    }
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: event.timeZone })
    } catch {
      throw Object.assign(new Error('Invalid event time zone.'), { status: 400 })
    }
    const recurrenceUntil = event.recurrenceUntil || undefined
    if (recurrenceUntil && (event.recurrence === 'none' || !isValidIsoDate(recurrenceUntil) || recurrenceUntil < event.date)) {
      throw Object.assign(new Error('Invalid recurrence end date.'), { status: 400 })
    }
    ids.add(event.id)
    return {
      id: event.id,
      title: event.title.trim(),
      date: event.date,
      ...(event.endDate ? { endDate: event.endDate } : {}),
      startTime: event.startTime,
      endTime: event.endTime,
      timeZone: event.timeZone,
      recurrence: event.recurrence,
      ...(recurrenceUntil ? { recurrenceUntil } : {}),
    }
  })
}

export function validateProjects(projects) {
  if (!Array.isArray(projects) || projects.length > 5000) {
    throw Object.assign(new Error('Invalid projects.'), { status: 400 })
  }
  const ids = new Set()
  return projects.map((project) => {
    if (!project || typeof project.id !== 'string' || !/^[-a-zA-Z0-9]{1,128}$/.test(project.id)
      || typeof project.name !== 'string' || !project.name.trim() || project.name.length > 180
      || typeof project.description !== 'string'
      || typeof project.status !== 'string'
      || !Array.isArray(project.members)
      || !Array.isArray(project.entries)
      || !Array.isArray(project.tasks)
      || ids.has(project.id)) {
      throw Object.assign(new Error('Invalid project.'), { status: 400 })
    }
    for (const investment of project.investments ?? []) {
      if (!investment || typeof investment.id !== 'string' || typeof investment.label !== 'string'
        || !Number.isFinite(investment.amount) || investment.amount <= 0
        || !Number.isInteger(investment.usefulLifeMonths) || investment.usefulLifeMonths <= 0
        || !/^\d{4}-(0[1-9]|1[0-2])$/.test(investment.startMonth)) {
        throw Object.assign(new Error('Invalid project investment.'), { status: 400 })
      }
    }
    ids.add(project.id)
    return project
  })
}
