import { Fragment, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  FileText,
  FolderKanban,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  WalletCards,
  X,
} from 'lucide-react'
import { VirtualList } from '../VirtualList'
import { projectMemberDetails, projectMemberSalaryTotal, projectNoteIds, projectTotal } from '../projectUtils'
import { noteColorHex, noteColorOptions } from '../utils'
import type { Entry, Locale, MemberEditDraft, Project, View, Workspace } from '../types'

interface ProjectsViewProps {
  workspace: Workspace
  locale: Locale
  t: Record<string, string>
  selectedProject: Project | undefined
  setWorkspace: Dispatch<SetStateAction<Workspace>>
  setSelectedProjectId: Dispatch<SetStateAction<string>>
  setSelectedNoteId: Dispatch<SetStateAction<string>>
  setView: Dispatch<SetStateAction<View>>
  createProject: () => void
  deleteProject: () => void
  formatMoney: (amount: number) => string
  formatBudgetMonth: (month: string) => string
  projectStatus: (status: string) => string
  openEmojiPickerFor: string | null
  setOpenEmojiPickerFor: Dispatch<SetStateAction<string | null>>
  emojiOptions: string[]
  taskDraft: string
  setTaskDraft: Dispatch<SetStateAction<string>>
  taskDueDate: string
  setTaskDueDate: Dispatch<SetStateAction<string>>
  taskPriority: "low" | "medium" | "high"
  setTaskPriority: Dispatch<SetStateAction<"low" | "medium" | "high">>
  taskAssignee: string
  setTaskAssignee: Dispatch<SetStateAction<string>>
  editingTaskId: string
  setEditingTaskId: Dispatch<SetStateAction<string>>
  taskEditDraft: string
  setTaskEditDraft: Dispatch<SetStateAction<string>>
  toggleTask: (taskId: string) => void
  updateTask: (taskId: string, patch: Partial<{ dueDate?: string; priority?: "low" | "medium" | "high"; assignee?: string }>) => void
  saveTaskEdit: () => void
  removeTask: (taskId: string) => void
  addTask: (event: FormEvent<HTMLFormElement>) => void
  attachNoteToProject: (noteId: string) => void
  unlinkNoteFromProject: (noteId: string) => void
  entryDraft: { label: string; amount: string; kind: Entry['kind']; frequency: NonNullable<Entry['frequency']> }
  setEntryDraft: Dispatch<SetStateAction<{ label: string; amount: string; kind: Entry['kind']; frequency: NonNullable<Entry['frequency']> }>>
  editingEntryId: string
  setEditingEntryId: Dispatch<SetStateAction<string>>
  entryEditDraft: { label: string; amount: string; kind: Entry['kind']; frequency: NonNullable<Entry['frequency']> }
  setEntryEditDraft: Dispatch<SetStateAction<{ label: string; amount: string; kind: Entry['kind']; frequency: NonNullable<Entry['frequency']> }>>
  beginEntryEdit: (entry: Entry) => void
  saveEntryEdit: (event: FormEvent<HTMLFormElement>) => void
  removeEntry: (entryId: string) => void
  addEntry: (event: FormEvent<HTMLFormElement>) => void
  personDraft: string
  setPersonDraft: Dispatch<SetStateAction<string>>
  addPerson: (event: FormEvent<HTMLFormElement>) => void
  editingMemberIndex: number | null
  setEditingMemberIndex: Dispatch<SetStateAction<number | null>>
  memberEditDraft: MemberEditDraft
  setMemberEditDraft: Dispatch<SetStateAction<MemberEditDraft>>
  saveMemberEdit: (event: FormEvent<HTMLFormElement>) => void
  removeMember: (memberIndex: number) => void
}

export default function ProjectsView(props: ProjectsViewProps) {
  const {
    workspace, locale, t, selectedProject, setWorkspace, setSelectedProjectId,
    setSelectedNoteId, setView, createProject, deleteProject, formatMoney, formatBudgetMonth,
    projectStatus, openEmojiPickerFor, setOpenEmojiPickerFor, emojiOptions, taskDraft,
    setTaskDraft, taskDueDate, setTaskDueDate, taskPriority, setTaskPriority, taskAssignee, setTaskAssignee,
    editingTaskId, setEditingTaskId, taskEditDraft, setTaskEditDraft,
    toggleTask, updateTask, saveTaskEdit, removeTask, addTask, attachNoteToProject, unlinkNoteFromProject,
    entryDraft, setEntryDraft, editingEntryId, setEditingEntryId, entryEditDraft,
    setEntryEditDraft, beginEntryEdit, saveEntryEdit, removeEntry, addEntry, personDraft,
    setPersonDraft, addPerson, editingMemberIndex, setEditingMemberIndex, memberEditDraft,
    setMemberEditDraft, saveMemberEdit, removeMember,
  } = props

  return (
<section className="projects-page page-enter">
              <div className="page-heading-row project-heading">
                <div>
                  <p className="eyebrow">{t.projectEyebrow}</p>
                  <h1>{t.projects}</h1>
                  <p className="page-subtitle">{t.startHere}</p>
                </div>
                <button className="primary-button" onClick={createProject}>
                  <Plus size={16} />
                  {t.newProject}
                </button>
              </div>
              <div className="project-layout">
                <div className="project-list-panel">
                  <div className="panel-caption">
                    {t.overview}
                    <span>{workspace.projects.length}</span>
                  </div>
                  <div className="project-switcher-control-wrap">
                    <select
                      className="project-switcher-control"
                      value={selectedProject?.id ?? ""}
                      aria-label={t.switchProject}
                      onChange={(event) => setSelectedProjectId(event.target.value)}
                      disabled={!workspace.projects.length}
                    >
                      {workspace.projects.map((project) => (
                        <option key={project.id} value={project.id}>{project.name}</option>
                      ))}
                    </select>
                    <ChevronDown size={15} aria-hidden="true" />
                  </div>
                  {workspace.projects.length > 50 ? (
                    <VirtualList
                      items={workspace.projects}
                      estimateSize={52}
                      getItemKey={(project) => project.id}
                      renderItem={(project, index) => {
                        const revenue = projectTotal(project.entries, "revenue");
                        const costs = projectTotal(project.entries, "expense") + projectMemberSalaryTotal(project);
                        return (
                          <button
                            key={project.id}
                            className={`project-list-item ${selectedProject?.id === project.id ? "project-selected" : ""}`}
                            onClick={() => setSelectedProjectId(project.id)}
                          >
                            <span className={`project-symbol project-symbol-${index % 3}`}>
                              <span>{project.icon ?? "📁"}</span>
                            </span>
                            <span className="project-list-copy">
                              <strong>{project.name}</strong>
                              <small>{projectStatus(project.status)}</small>
                            </span>
                            <span className="project-mini-net">{formatMoney(revenue - costs)}</span>
                          </button>
                        );
                      }}
                    />
                  ) : workspace.projects.map((project, index) => {
                    const revenue = projectTotal(project.entries, "revenue");
                    const costs = projectTotal(project.entries, "expense") + projectMemberSalaryTotal(project);
                    return (
                      <button
                        key={project.id}
                        className={`project-list-item ${selectedProject?.id === project.id ? "project-selected" : ""}`}
                        onClick={() => setSelectedProjectId(project.id)}
                      >
                        <span className={`project-symbol project-symbol-${index % 3}`}>
                          <span>{project.icon ?? "📁"}</span>
                        </span>
                        <span className="project-list-copy">
                          <strong>{project.name}</strong>
                          <small>{projectStatus(project.status)}</small>
                        </span>
                        <span className="project-mini-net">{formatMoney(revenue - costs)}</span>
                      </button>
                    );
                  })}
                  {workspace.projects.length === 0 && (
                    <div className="empty-project-list">
                      <FolderKanban size={22} />
                      <p>{t.emptyProject}</p>
                    </div>
                  )}
                </div>
                {selectedProject ? (
                  <div className="project-detail">
                    <div className="project-detail-header">
                      <div className="emoji-picker-anchor">
                        <button
                          type="button"
                          className="project-icon-button"
                          title={t.projectIcon}
                          aria-label={t.projectIcon}
                          onClick={() => setOpenEmojiPickerFor((current) => current === selectedProject.id ? null : selectedProject.id)}
                        >{selectedProject.icon ?? "📁"}</button>
                        {openEmojiPickerFor === selectedProject.id && (
                          <div className="emoji-picker" role="group" aria-label={t.chooseEmoji}>
                            {emojiOptions.map((emoji) => (
                              <button
                                type="button"
                                key={emoji}
                                title={`${t.chooseEmoji}: ${emoji}`}
                                aria-label={`${t.chooseEmoji}: ${emoji}`}
                                onClick={() => {
                                  setWorkspace((current) => ({
                                    ...current,
                                    projects: current.projects.map((project) => project.id === selectedProject.id ? { ...project, icon: emoji } : project),
                                  }));
                                  setOpenEmojiPickerFor(null);
                                }}
                              >{emoji}</button>
                            ))}
                            <button
                              type="button"
                              className="emoji-reset"
                              onClick={() => {
                                setWorkspace((current) => ({
                                  ...current,
                                  projects: current.projects.map((project) => project.id === selectedProject.id ? { ...project, icon: "📁" } : project),
                                }));
                                setOpenEmojiPickerFor(null);
                              }}
                            ><RotateCcw size={14} />{t.resetEmoji}</button>
                          </div>
                        )}
                      </div>
                      <div className="project-title-fields">
                        <input
                          className="project-name-input"
                          value={selectedProject.name}
                          onChange={(event) =>
                            setWorkspace((current) => ({
                              ...current,
                              projects: current.projects.map((project) =>
                                project.id === selectedProject.id
                                  ? { ...project, name: event.target.value }
                                  : project,
                              ),
                            }))
                          }
                          aria-label={t.projectPlaceholder}
                        />
                        <input
                          className="project-description-input"
                          value={selectedProject.description}
                          onChange={(event) =>
                            setWorkspace((current) => ({
                              ...current,
                              projects: current.projects.map((project) =>
                                project.id === selectedProject.id
                                  ? {
                                      ...project,
                                      description: event.target.value,
                                    }
                                  : project,
                              ),
                            }))
                          }
                          placeholder={t.descriptionPlaceholder}
                          aria-label={t.descriptionPlaceholder}
                        />
                      </div>
                      <select
                        className="status-select"
                        value={selectedProject.status === "Planification" ? "Planning" : selectedProject.status}
                        aria-label={t.projectStatus}
                        onChange={(event) => setWorkspace((current) => ({
                          ...current,
                          projects: current.projects.map((project) => project.id === selectedProject.id ? { ...project, status: event.target.value } : project),
                        }))}
                      >
                        <option value="Planning">{t.planningStatus}</option>
                        <option value="In progress">{t.progressStatus}</option>
                        <option value="Completed">{t.completedStatus}</option>
                        <option value="On hold">{t.onHoldStatus}</option>
                      </select>
                      <button type="button" className="icon-button delete-project-button" title={t.deleteProject} aria-label={t.deleteProject} onClick={deleteProject}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="tasks-section">
                      <div className="section-title-row">
                        <div>
                          <p className="eyebrow">{t.tasksEyebrow}</p>
                          <h2>{t.tasks}</h2>
                        </div>
                        <span className="team-count">
                          {
                            (selectedProject.tasks ?? []).filter(
                              (task) => task.done,
                            ).length
                          }
                          /{(selectedProject.tasks ?? []).length}
                        </span>
                      </div>
                      <div className="project-linked-pages">
                        <div className="project-linked-heading">
                          <span>{t.linkedPages}</span>
                          <span className="project-note-select-wrap">
                            <select
                              value=""
                              aria-label={t.attachNote}
                              onChange={(event) => attachNoteToProject(event.target.value)}
                            >
                              <option value="" disabled>{t.attachNote}</option>
                              {workspace.notes.filter((note) => !projectNoteIds(selectedProject).includes(note.id)).map((note) => (
                                <option value={note.id} key={note.id}>{note.title}</option>
                              ))}
                            </select>
                            <ChevronDown size={13} aria-hidden="true" />
                          </span>
                        </div>
                        {projectNoteIds(selectedProject).length ? (
                          <div className="project-note-list">
                            {projectNoteIds(selectedProject).map((noteId) => {
                              const note = workspace.notes.find((item) => item.id === noteId);
                              if (!note) return null;
                              return (
                                <div className="project-note-item" key={note.id}>
                                                                      <button className="project-note-link" onClick={() => { setSelectedNoteId(note.id); setView("notes"); }}>
                                    <FileText size={13} />
                                    <span>{note.title}</span>
                                    <ArrowUpRight size={12} />
                                  </button>
                                  <button type="button" className="icon-button mini-icon" title={`${t.unlinkNote}: ${note.title}`} aria-label={`${t.unlinkNote}: ${note.title}`} onClick={() => unlinkNoteFromProject(note.id)}><X size={13} /></button>
                                </div>
                              );
                            })}
                          </div>
                        ) : <p className="project-no-pages">{t.noLinkedPages}</p>}
                      </div>
                      <div className="task-list">
                        {(selectedProject.tasks ?? []).map((task) => (
                          <div className={`task-row ${task.done ? "task-done" : ""}`} key={task.id}>
                            <input type="checkbox" checked={task.done} aria-label={task.text} onChange={() => toggleTask(task.id)} />
                            {editingTaskId === task.id ? (
                              <>
                                <input className="task-edit-input" value={taskEditDraft} aria-label={t.editTask} onChange={(event) => setTaskEditDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") saveTaskEdit(); }} />
                                <div className="row-actions">
                                  <button type="button" className="icon-button mini-icon" title={t.save} aria-label={t.save} onClick={saveTaskEdit}><Check size={13} /></button>
                                  <button type="button" className="icon-button mini-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setEditingTaskId("")}><X size={13} /></button>
                                </div>
                              </>
                            ) : (
                              <>
                                <span className="task-text">{task.text}</span>
                                <input
                                  type="date"
                                  className="task-due-input"
                                  value={task.dueDate ?? ''}
                                  aria-label={t.taskDueDate}
                                  onChange={(event) => updateTask(task.id, { dueDate: event.target.value || undefined })}
                                />
                                <select className="task-priority-select" value={task.priority ?? 'medium'} aria-label={t.taskPriority} onChange={(event) => updateTask(task.id, { priority: event.target.value as 'low' | 'medium' | 'high' })}>
                                  <option value="low">{t.priorityLow}</option>
                                  <option value="medium">{t.priorityMedium}</option>
                                  <option value="high">{t.priorityHigh}</option>
                                </select>
                                <input
                                  className="task-assignee-input"
                                  value={task.assignee ?? ''}
                                  placeholder={t.taskAssignee}
                                  aria-label={t.taskAssignee}
                                  onChange={(event) => updateTask(task.id, { assignee: event.target.value || undefined })}
                                />
                                <div className="row-actions">
                                  <button type="button" className="icon-button mini-icon" title={`${t.editTask}: ${task.text}`} aria-label={`${t.editTask}: ${task.text}`} onClick={() => { setEditingTaskId(task.id); setTaskEditDraft(task.text); }}><Pencil size={12} /></button>
                                  <button type="button" className="icon-button mini-icon" title={`${t.removeTask}: ${task.text}`} aria-label={`${t.removeTask}: ${task.text}`} onClick={() => removeTask(task.id)}><Trash2 size={12} /></button>
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                      <form className="add-task-form" onSubmit={addTask}>
                        <input
                          value={taskDraft}
                          onChange={(event) => setTaskDraft(event.target.value)}
                          placeholder={t.taskPlaceholder}
                          aria-label={t.addTask}
                        />
                        <input type="date" value={taskDueDate} onChange={(event) => setTaskDueDate(event.target.value)} aria-label={t.taskDueDate} />
                        <select value={taskPriority} onChange={(event) => setTaskPriority(event.target.value as 'low' | 'medium' | 'high')} aria-label={t.taskPriority}>
                          <option value="low">{t.priorityLow}</option>
                          <option value="medium">{t.priorityMedium}</option>
                          <option value="high">{t.priorityHigh}</option>
                        </select>
                        <input value={taskAssignee} onChange={(event) => setTaskAssignee(event.target.value)} placeholder={t.taskAssignee} aria-label={t.taskAssignee} />
                        <button
                          className="icon-button add-entry-button"
                          type="submit"
                          title={t.addTask}
                          aria-label={t.addTask}
                        >
                          <Plus size={16} />
                        </button>
                      </form>
                    </div>
                    <div className="finance-section">
                      <div className="section-title-row">
                        <div>
                          <p className="eyebrow">{t.projectionPeriod}</p>
                          <h2>{t.finances}</h2>
                        </div>
                        <WalletCards size={19} />
                      </div>
                      {(() => {
                        const revenue = projectTotal(
                          selectedProject.entries,
                          "revenue",
                        );
                        const costs = projectTotal(
                          selectedProject.entries,
                          "expense",
                        ) + projectMemberSalaryTotal(selectedProject);
                        const net = revenue - costs;
                        return (
                          <div className="finance-cards">
                            <div className="finance-card revenue-card">
                              <span>{t.projectedRevenue}</span>
                              <strong>{formatMoney(revenue)}</strong>
                              <small>
                                <ArrowUpRight size={13} />
                                {t.forecast}
                              </small>
                            </div>
                            <div className="finance-card cost-card">
                              <span>{t.costs}</span>
                              <strong>{formatMoney(costs)}</strong>
                              <small>
                                <ArrowDownRight size={13} />
                                {t.plannedCosts}
                              </small>
                            </div>
                            <div
                              className={`finance-card net-card ${net < 0 ? "negative-net" : ""}`}
                            >
                              <span>{t.net}</span>
                              <strong>{formatMoney(net)}</strong>
                              <small>
                                <CalendarDays size={13} />
                                {t.projectionPeriod}
                              </small>
                            </div>
                          </div>
                        );
                      })()}
                      <div className="ledger-list">
                        <div className="ledger-head">
                          <span>{t.finances}</span>
                          <span>{t.amount}</span>
                        </div>
                                                  {selectedProject.members.map((member, index) => {
                                                    const details = projectMemberDetails(selectedProject, index);
                                                    if (!details.salaryAmount && !details.bonusAmount) return null;
                                                    const annualSalary = details.salaryAmount * (details.salaryFrequency === "monthly" ? 12 : 1);
                                                    return (
                                                      <Fragment key={`team-payroll-${index}`}>
                                                        {details.salaryAmount > 0 && <div className="ledger-row team-salary-row">
                                                          <span className="ledger-icon expense" />
                                                          <span className="ledger-label">{member} · {t.teamSalary}</span>
                                                          <span className="ledger-frequency">{t.annual}</span>
                                                          <span className="ledger-amount expense">−{formatMoney(annualSalary)}</span>
                                                        </div>}
                                                        {details.bonusAmount > 0 && <div className="ledger-row team-salary-row">
                                                          <span className="ledger-icon expense" />
                                                          <span className="ledger-label">{member} · {t.budgetBonus}</span>
                                                          <span className="ledger-frequency">{formatBudgetMonth(details.bonusMonth)}</span>
                                                          <span className="ledger-amount expense">−{formatMoney(details.bonusAmount)}</span>
                                                        </div>}
                                                      </Fragment>
                                                    );
                                                  })}
                        {selectedProject.entries.map((entry) => editingEntryId === entry.id ? (
                          <form className="ledger-edit-row" key={entry.id} onSubmit={saveEntryEdit}>
                            <input value={entryEditDraft.label} aria-label={t.lineName} onChange={(event) => setEntryEditDraft((current) => ({ ...current, label: event.target.value }))} />
                            <select value={entryEditDraft.kind} aria-label={t.expense} onChange={(event) => setEntryEditDraft((current) => ({ ...current, kind: event.target.value as Entry["kind"] }))}>
                              <option value="expense">{t.expense}</option>
                              <option value="revenue">{t.revenue}</option>
                            </select>
                            <select value={entryEditDraft.frequency} aria-label={t.frequency} onChange={(event) => setEntryEditDraft((current) => ({ ...current, frequency: event.target.value as NonNullable<Entry["frequency"]> }))}>
                              <option value="one-time">{t.oneTime}</option>
                              <option value="monthly">{t.monthly}</option>
                              <option value="annual">{t.annual}</option>
                            </select>
                            <input type="number" min="0.01" step="0.01" value={entryEditDraft.amount} aria-label={t.amount} onChange={(event) => setEntryEditDraft((current) => ({ ...current, amount: event.target.value }))} />
                            <div className="row-actions">
                              <button type="submit" className="icon-button mini-icon" title={t.save} aria-label={t.save}><Check size={13} /></button>
                              <button type="button" className="icon-button mini-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setEditingEntryId("")}><X size={13} /></button>
                            </div>
                          </form>
                        ) : (
                          <div className="ledger-row" key={entry.id}>
                            <span className={`ledger-icon ${entry.kind}`} />
                            <span className="ledger-label">{entry.label}</span>
                            <span className="ledger-frequency">
                              {entry.frequency === "monthly" ? t.monthly : entry.frequency === "annual" ? t.annual : t.oneTime}
                            </span>
                            <span className={`ledger-amount ${entry.kind}`}>
                              {entry.kind === "revenue" ? "+" : "−"}{formatMoney(entry.amount)}
                            </span>
                            <div className="row-actions">
                              {entry.sourceNoteId ? (
                                <button type="button" className="icon-button mini-icon" title={t.editInNote} aria-label={t.editInNote} onClick={() => { setSelectedNoteId(entry.sourceNoteId!); setView("notes"); }}><FileText size={12} /></button>
                              ) : (
                                <>
                                  <button type="button" className="icon-button mini-icon" title={`${t.editEntry}: ${entry.label}`} aria-label={`${t.editEntry}: ${entry.label}`} onClick={() => beginEntryEdit(entry)}><Pencil size={12} /></button>
                                  <button type="button" className="icon-button mini-icon" title={`${t.removeEntry}: ${entry.label}`} aria-label={`${t.removeEntry}: ${entry.label}`} onClick={() => removeEntry(entry.id)}><Trash2 size={12} /></button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                        {!selectedProject.entries.length && projectMemberSalaryTotal(selectedProject) === 0 && (
                          <p className="empty-ledger">{t.noEntries}</p>
                        )}
                        <form className="add-entry-form" onSubmit={addEntry}>
                          <input
                            value={entryDraft.label}
                            onChange={(event) =>
                              setEntryDraft((current) => ({
                                ...current,
                                label: event.target.value,
                              }))
                            }
                            placeholder={t.linePlaceholder}
                            aria-label={t.lineName}
                          />
                          <select
                            value={entryDraft.kind}
                            onChange={(event) =>
                              setEntryDraft((current) => ({
                                ...current,
                                kind: event.target.value as Entry["kind"],
                              }))
                            }
                            aria-label={t.expense}
                          >
                            <option value="expense">{t.expense}</option>
                            <option value="revenue">{t.revenue}</option>
                          </select>
                          <select
                            value={entryDraft.frequency}
                            onChange={(event) =>
                              setEntryDraft((current) => ({
                                ...current,
                                frequency: event.target.value as NonNullable<
                                  Entry["frequency"]
                                >,
                              }))
                            }
                            aria-label={t.frequency}
                          >
                            <option value="one-time">{t.oneTime}</option>
                            <option value="monthly">{t.monthly}</option>
                            <option value="annual">{t.annual}</option>
                          </select>
                          <label className="amount-input">
                            <span>{workspace.settings.currency}</span>
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={entryDraft.amount}
                              onChange={(event) =>
                                setEntryDraft((current) => ({
                                  ...current,
                                  amount: event.target.value,
                                }))
                              }
                              placeholder="0.00"
                              aria-label={t.amount}
                            />
                          </label>
                          <button
                            className="icon-button add-entry-button"
                            type="submit"
                            title={t.addLine}
                            aria-label={t.addLine}
                          >
                            <Plus size={17} />
                          </button>
                        </form>
                      </div>
                    </div>
                    <div className="team-section">
                      <div className="section-title-row">
                        <div>
                          <p className="eyebrow">{t.teamEyebrow}</p>
                          <h2>{t.team}</h2>
                        </div>
                        <span className="team-count">
                          <Users size={14} />
                          {selectedProject.members.length}
                        </span>
                      </div>
                      <div className="team-list">
                        {selectedProject.members.map((member, index) => {
                          const details = projectMemberDetails(selectedProject, index);
                          const role = details.role === "Project lead" ? t.projectLead : details.role === "Contributor" ? t.contributor : details.role;
                          return (
                          <div className={`team-member-card ${editingMemberIndex === index ? "team-member-card-editing" : ""}`} key={`${member}-${index}`}>
                            {editingMemberIndex === index ? (
                              <form className="team-member-edit" onSubmit={saveMemberEdit}>
                                <label>{t.memberName}<input autoFocus value={memberEditDraft.name} aria-label={t.memberName} onChange={(event) => setMemberEditDraft((current) => ({ ...current, name: event.target.value }))} /></label>
                                <label>{t.memberRole}<input value={memberEditDraft.role} aria-label={t.memberRole} onChange={(event) => setMemberEditDraft((current) => ({ ...current, role: event.target.value }))} /></label>
                                <div className="member-color-field">
                                  <span>{t.memberColor}</span>
                                  <div className="note-color-picker" role="group" aria-label={t.memberColor}>
                                    {noteColorOptions.map((option) => {
                                      const label = locale === "fr" ? option.french : option.english;
                                      return (
                                        <button
                                          type="button"
                                          className="note-color-option"
                                          key={option.value}
                                          title={`${t.memberColor}: ${label}`}
                                          aria-label={`${t.memberColor}: ${label}`}
                                          aria-pressed={memberEditDraft.color === option.value}
                                          onClick={() => setMemberEditDraft((current) => ({ ...current, color: option.value }))}
                                        >
                                          <span style={{ backgroundColor: option.hex }} />
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                                <label>{t.salaryAmount}<span className="member-salary-fields"><span>{workspace.settings.currency}</span><input type="number" min="0" step="0.01" value={memberEditDraft.salaryAmount} aria-label={t.salaryAmount} onChange={(event) => setMemberEditDraft((current) => ({ ...current, salaryAmount: event.target.value }))} /><select value={memberEditDraft.salaryFrequency} aria-label={t.salaryFrequency} onChange={(event) => setMemberEditDraft((current) => ({ ...current, salaryFrequency: event.target.value as MemberEditDraft["salaryFrequency"] }))}><option value="monthly">{t.monthly}</option><option value="annual">{t.annual}</option></select></span></label>
                                <label>{t.bonusAmount}<span className="member-salary-fields"><span>{workspace.settings.currency}</span><input type="number" min="0" step="0.01" value={memberEditDraft.bonusAmount} aria-label={t.bonusAmount} onChange={(event) => setMemberEditDraft((current) => ({ ...current, bonusAmount: event.target.value }))} /></span></label>
                                <label>{t.bonusMonth}<input type="month" value={memberEditDraft.bonusMonth} aria-label={t.bonusMonth} required={Number(memberEditDraft.bonusAmount) > 0} onChange={(event) => setMemberEditDraft((current) => ({ ...current, bonusMonth: event.target.value }))} /></label>
                                <details className="member-note-links">
                                  <summary>{t.linkedPages} ({memberEditDraft.noteIds.length})</summary>
                                  {workspace.notes.map((note) => (
                                    <label key={note.id}><input type="checkbox" checked={memberEditDraft.noteIds.includes(note.id)} onChange={(event) => setMemberEditDraft((current) => ({ ...current, noteIds: event.target.checked ? [...current.noteIds, note.id] : current.noteIds.filter((id) => id !== note.id) }))} />{note.title}</label>
                                  ))}
                                </details>
                                <div className="row-actions">
                                  <button type="submit" className="icon-button mini-icon" title={t.save} aria-label={t.save}><Check size={13} /></button>
                                  <button type="button" className="icon-button mini-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setEditingMemberIndex(null)}><X size={13} /></button>
                                </div>
                              </form>
                            ) : (
                              <>
                                <div className="team-member">
                                  <span className="member-avatar" style={{ backgroundColor: `${noteColorHex(details.color)}22`, color: noteColorHex(details.color) }}>
                                    {member.split(" ").map((part) => part[0]).join("").slice(0, 2)}
                                  </span>
                                  <strong>{member}</strong>
                                  <span>{role}</span>
                                  {(details.salaryAmount > 0 || details.bonusAmount > 0) && <small>{details.salaryAmount > 0 ? `${formatMoney(details.salaryAmount)} / ${details.salaryFrequency === "monthly" ? t.monthly : t.annual}` : ""}{details.bonusAmount > 0 ? `${details.salaryAmount > 0 ? " · " : ""}${t.budgetBonus} ${formatMoney(details.bonusAmount)} · ${formatBudgetMonth(details.bonusMonth)}` : ""}</small>}
                                </div>
                                <div className="row-actions">
                                  <button type="button" className="icon-button mini-icon" title={`${t.editMember}: ${member}`} aria-label={`${t.editMember}: ${member}`} onClick={() => { setEditingMemberIndex(index); setMemberEditDraft({ name: member, role: details.role === "Project lead" ? t.projectLead : details.role === "Contributor" ? t.contributor : details.role, salaryAmount: details.salaryAmount ? String(details.salaryAmount) : "", salaryFrequency: details.salaryFrequency, bonusAmount: details.bonusAmount ? String(details.bonusAmount) : "", bonusMonth: details.bonusMonth, noteIds: details.noteIds, color: details.color }); }}><Pencil size={12} /></button>
                                  <button type="button" className="icon-button mini-icon" title={`${t.removeMember}: ${member}`} aria-label={`${t.removeMember}: ${member}`} onClick={() => removeMember(index)}><Trash2 size={12} /></button>
                                </div>
                              </>
                            )}
                          </div>
                          );
                        })}
                      </div>
                      <form className="add-person-form" onSubmit={addPerson}>
                        <div className="add-person-icon">
                          <Plus size={15} />
                        </div>
                        <input
                          value={personDraft}
                          onChange={(event) =>
                            setPersonDraft(event.target.value)
                          }
                          placeholder={t.memberPlaceholder}
                          aria-label={t.addPerson}
                        />
                        <button type="submit" disabled={!personDraft.trim()}>
                          {t.addPerson}
                        </button>
                      </form>
                    </div>
                  </div>
                ) : (
                  <div className="project-empty-state">
                    <FolderKanban size={28} />
                    <p>{t.emptyProject}</p>
                    <button className="primary-button" onClick={createProject}>
                      <Plus size={16} />
                      {t.newProject}
                    </button>
                  </div>
                )}
              </div>
            </section>

  )
}
