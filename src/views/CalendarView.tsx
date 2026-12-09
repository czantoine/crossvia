import { useState, type FormEvent, type Dispatch, type SetStateAction } from 'react'
import {
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import type { CalendarEvent, CalendarRecurrence, Note } from '../types'

export type CalendarEventDraft = {
  title: string
  date: string
  endDate: string
  startTime: string
  endTime: string
  timeZone: string
  recurrence: CalendarRecurrence
  recurrenceUntil: string
}

export type CalendarLabels = Record<string, string>

interface CalendarViewProps {
  locale: 'en' | 'fr'
  t: CalendarLabels
  calendarMonth: Date
  calendarDate: string
  calendarCells: Date[]
  calendarWeekdays: string[]
  calendarNotesByDate: Map<string, Note[]>
  calendarEventsByDate: Map<string, CalendarEvent[]>
  selectedCalendarLabel: string
  selectedCalendarEvents: CalendarEvent[]
  selectedCalendarNotes: Note[]
  calendarEventFormOpen: boolean
  editingCalendarEventId: string
  calendarEventError: string
  calendarEventDraft: CalendarEventDraft
  calendarTimeZones: string[]
  hasDatedNotes: boolean
  setCalendarDate: Dispatch<SetStateAction<string>>
  setCalendarMonth: Dispatch<SetStateAction<Date>>
  setCalendarEventFormOpen: Dispatch<SetStateAction<boolean>>
  setCalendarEventError: Dispatch<SetStateAction<string>>
  setCalendarEventDraft: Dispatch<SetStateAction<CalendarEventDraft>>
  setSelectedNoteId: Dispatch<SetStateAction<string>>
  setView: (view: 'notes') => void
  moveCalendarMonth: (offset: number) => void
  openCalendarEventForm: (event?: CalendarEvent, startDate?: string, endDate?: string) => void
  moveCalendarEvent: (eventId: string, targetDate: string) => void
  saveCalendarEvent: (formEvent: FormEvent<HTMLFormElement>) => void
  deleteCalendarEvent: (eventId: string) => void
  createCalendarNote: () => void
  selectToday: () => void
  calendarRecurrenceLabel: (recurrence: CalendarRecurrence) => string
  noteColorHex: (color: string) => string
}

export default function CalendarView({
  locale,
  t,
  calendarMonth,
  calendarDate,
  calendarCells,
  calendarWeekdays,
  calendarNotesByDate,
  calendarEventsByDate,
  selectedCalendarLabel,
  selectedCalendarEvents,
  selectedCalendarNotes,
  calendarEventFormOpen,
  editingCalendarEventId,
  calendarEventError,
  calendarEventDraft,
  calendarTimeZones,
  hasDatedNotes,
  setCalendarDate,
  setCalendarMonth,
  setCalendarEventFormOpen,
  setCalendarEventError,
  setCalendarEventDraft,
  setSelectedNoteId,
  setView,
  moveCalendarMonth,
  openCalendarEventForm,
  moveCalendarEvent,
  saveCalendarEvent,
  deleteCalendarEvent,
  createCalendarNote,
  selectToday,
  calendarRecurrenceLabel,
  noteColorHex,
}: CalendarViewProps) {
  const [rangeStart, setRangeStart] = useState<string>("")
  const [rangeEnd, setRangeEnd] = useState<string>("")
  const [rangeSelecting, setRangeSelecting] = useState(false)

  const isInRange = (isoDate: string) => {
    if (!rangeStart) return false
    const end = rangeEnd || rangeStart
    const lower = rangeStart < end ? rangeStart : end
    const upper = rangeStart > end ? rangeStart : end
    return isoDate >= lower && isoDate <= upper
  }

  const finishRange = () => {
    if (!rangeSelecting || !rangeStart) return
    const end = rangeEnd || rangeStart
    const lower = rangeStart < end ? rangeStart : end
    const upper = rangeStart > end ? rangeStart : end
    setRangeSelecting(false)
    setRangeStart("")
    setRangeEnd("")
    openCalendarEventForm(undefined, lower, upper)
  }

  return (
    <section className="calendar-page page-enter">
      <div className="page-heading-row calendar-heading-row">
        <div>
          <p className="eyebrow">{t.calendarEyebrow}</p>
          <h1>{t.calendar}</h1>
          <p className="page-subtitle">{t.calendarSubtitle}</p>
        </div>
        <div className="calendar-month-controls">
          <button
            type="button"
            className="icon-button"
            title={t.calendarPreviousMonth}
            aria-label={t.calendarPreviousMonth}
            onClick={() => moveCalendarMonth(-1)}
          >
            <ChevronLeft size={17} />
          </button>
          <h2>{new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { month: "long", year: "numeric" }).format(calendarMonth)}</h2>
          <button
            type="button"
            className="icon-button"
            title={t.calendarNextMonth}
            aria-label={t.calendarNextMonth}
            onClick={() => moveCalendarMonth(1)}
          >
            <ChevronRight size={17} />
          </button>
          <button
            type="button"
            className="secondary-button calendar-today-button"
            onClick={selectToday}
          >
            {t.calendarToday}
          </button>
        </div>
      </div>
      <div className="calendar-layout">
        <section className="calendar-board" aria-label={t.calendar}>
          <div className="calendar-weekdays">
            {calendarWeekdays.map((weekday, index) => <span key={`${weekday}-${index}`}>{weekday}</span>)}
          </div>
          <div className="calendar-grid">
            {calendarCells.map((day) => {
              const isoDate = localIsoDate(day)
              const dayNotes = calendarNotesByDate.get(isoDate) ?? []
              const dayEvents = calendarEventsByDate.get(isoDate) ?? []
              const dayEntryCount = dayEvents.length + dayNotes.length
              const outsideMonth = day.getMonth() !== calendarMonth.getMonth()
              return (
                <div
                  className={`calendar-day${outsideMonth ? " calendar-day-outside" : ""}${isoDate === calendarDate ? " calendar-day-selected" : ""}${isInRange(isoDate) ? " calendar-day-in-range" : ""}`}
                  key={isoDate}
                  onPointerDown={(event) => {
                    if ((event.target as HTMLElement).closest('button')) return
                    setCalendarDate(isoDate)
                    setRangeStart(isoDate)
                    setRangeEnd(isoDate)
                    setRangeSelecting(true)
                  }}
                  onPointerEnter={() => { if (rangeSelecting) setRangeEnd(isoDate) }}
                  onPointerUp={finishRange}
                  onDoubleClick={() => openCalendarEventForm(undefined, isoDate, isoDate)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault()
                    const eventId = event.dataTransfer.getData('application/x-crossvia-calendar-event')
                    if (eventId) moveCalendarEvent(eventId, isoDate)
                  }}
                >
                  <button
                    type="button"
                    className="calendar-day-number"
                    aria-pressed={isoDate === calendarDate}
                    onClick={() => {
                      setCalendarDate(isoDate)
                      if (outsideMonth) setCalendarMonth(new Date(day.getFullYear(), day.getMonth(), 1))
                    }}
                  >
                    {day.getDate()}
                  </button>
                  <div className="calendar-day-notes">
                    {dayEvents.slice(0, 2).map((event) => (
                      <button type="button" draggable className="calendar-event-chip" key={event.id} title={`${event.startTime} ${event.title} · ${event.timeZone}`} aria-label={`${event.startTime} ${event.title}`} onDragStart={(eventDrag) => { eventDrag.dataTransfer.setData('application/x-crossvia-calendar-event', event.id); eventDrag.dataTransfer.effectAllowed = 'move' }} onClick={() => { setCalendarDate(isoDate); openCalendarEventForm(event) }}>
                        <CalendarClock size={10} aria-hidden="true" />
                        <time>{event.startTime}</time>
                        <span>{event.title}</span>
                      </button>
                    ))}
                    {dayNotes.slice(0, Math.max(0, 2 - dayEvents.length)).map((note) => (
                      <button type="button" className="calendar-note-chip" key={note.id} title={note.title} aria-label={note.title} onClick={() => { setSelectedNoteId(note.id); setView("notes") }}>
                        <span style={{ backgroundColor: noteColorHex(note.color) }} />{note.title}
                      </button>
                    ))}
                    {dayEntryCount > 2 && <span className="calendar-more-notes">+{dayEntryCount - 2}</span>}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
        <aside className="calendar-agenda">
          <p className="eyebrow">{t.calendarAgenda}</p>
          <h2>{selectedCalendarLabel}</h2>
          <button
            type="button"
            className="calendar-create-note"
            onClick={createCalendarNote}
          >
            <Plus size={14} />{t.calendarNewNote}
          </button>
          <button type="button" className="calendar-create-note" onClick={() => openCalendarEventForm()}>
            <CalendarClock size={14} />{t.calendarNewEvent}
          </button>
          {calendarEventFormOpen && (
            <form className="calendar-event-form" onSubmit={saveCalendarEvent}>
              <div className="calendar-event-form-heading">
                <strong>{editingCalendarEventId ? t.calendarEditEvent : t.calendarNewEvent}</strong>
                <button type="button" className="icon-button mini-icon" title={t.cancel} aria-label={t.cancel} onClick={() => { setCalendarEventFormOpen(false); setCalendarEventError("") }}><X size={14} /></button>
              </div>
              <label><span>{t.calendarEventTitle}</span><input autoFocus maxLength={180} required value={calendarEventDraft.title} onChange={(event) => setCalendarEventDraft((current) => ({ ...current, title: event.target.value }))} /></label>
              <div className="calendar-event-date-fields">
                <label><span>{t.calendarEventStartDate}</span><input type="date" required value={calendarEventDraft.date} onChange={(event) => setCalendarEventDraft((current) => ({ ...current, date: event.target.value, endDate: current.endDate < event.target.value ? event.target.value : current.endDate }))} /></label>
                <label><span>{t.calendarEventEndDate}</span><input type="date" min={calendarEventDraft.date} required value={calendarEventDraft.endDate} onChange={(event) => setCalendarEventDraft((current) => ({ ...current, endDate: event.target.value }))} /></label>
              </div>
              <div className="calendar-event-time-fields">
                <label><span>{t.calendarEventStart}</span><input type="time" required value={calendarEventDraft.startTime} onChange={(event) => setCalendarEventDraft((current) => ({ ...current, startTime: event.target.value }))} /></label>
                <label><span>{t.calendarEventEnd}</span><input type="time" min={calendarEventDraft.startTime} required value={calendarEventDraft.endTime} onChange={(event) => setCalendarEventDraft((current) => ({ ...current, endTime: event.target.value }))} /></label>
              </div>
              <label><span>{t.calendarEventTimeZone}</span><select value={calendarEventDraft.timeZone} onChange={(event) => setCalendarEventDraft((current) => ({ ...current, timeZone: event.target.value }))}>{calendarTimeZones.map((timeZone) => <option key={timeZone} value={timeZone}>{timeZone.replace(/_/g, " ")}</option>)}</select></label>
              <label><span>{t.calendarEventRecurrence}</span><select value={calendarEventDraft.recurrence} onChange={(event) => setCalendarEventDraft((current) => ({ ...current, recurrence: event.target.value as CalendarRecurrence }))}>
                <option value="none">{t.calendarNoRepeat}</option>
                <option value="daily">{t.calendarDaily}</option>
                <option value="weekly">{t.calendarWeekly}</option>
                <option value="monthly">{t.calendarMonthly}</option>
                <option value="yearly">{t.calendarYearly}</option>
              </select></label>
              {calendarEventDraft.recurrence !== "none" && <label><span>{t.calendarEventUntil}</span><input type="date" min={calendarEventDraft.date} value={calendarEventDraft.recurrenceUntil} onChange={(event) => setCalendarEventDraft((current) => ({ ...current, recurrenceUntil: event.target.value }))} /></label>}
              {calendarEventError && <p className="calendar-event-error" role="alert">{calendarEventError}</p>}
              <button type="submit" className="primary-button calendar-event-save"><Check size={14} />{t.calendarSaveEvent}</button>
            </form>
          )}
          {selectedCalendarEvents.map((event) => (
            <div className="calendar-agenda-event" key={event.id}>
              <div className="calendar-agenda-event-copy">
                <span className="calendar-agenda-dot" />
                <span><strong>{event.title}</strong><small>{event.startTime}–{event.endTime} · {event.timeZone}</small><small>{calendarRecurrenceLabel(event.recurrence)}{event.recurrenceUntil ? ` · ${event.recurrenceUntil}` : ""}</small></span>
              </div>
              <button type="button" className="icon-button mini-icon" title={`${t.calendarEditEvent}: ${event.title}`} aria-label={`${t.calendarEditEvent}: ${event.title}`} onClick={() => openCalendarEventForm(event)}><Pencil size={13} /></button>
              <button type="button" className="icon-button mini-icon calendar-event-delete" title={`${t.calendarDeleteEvent}: ${event.title}`} aria-label={`${t.calendarDeleteEvent}: ${event.title}`} onClick={() => deleteCalendarEvent(event.id)}><Trash2 size={13} /></button>
            </div>
          ))}
          {selectedCalendarNotes.length ? selectedCalendarNotes.map((note) => (
            <button
              type="button"
              className="calendar-agenda-note"
              key={note.id}
              onClick={() => { setSelectedNoteId(note.id); setView("notes") }}
            >
              <span className="calendar-agenda-dot" style={{ backgroundColor: noteColorHex(note.color) }} />
              <span><strong>{note.title}</strong><small>{note.folder}</small></span>
              <ChevronRight size={15} />
            </button>
          )) : !selectedCalendarEvents.length && !calendarEventFormOpen ? (
            <p className="calendar-empty">{hasDatedNotes ? t.calendarNoNotes : t.calendarEmpty}</p>
          ) : null}
        </aside>
      </div>
    </section>
  )
}

function localIsoDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
