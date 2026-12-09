import { lazy, Suspense, useEffect, useState, type ComponentProps, type Dispatch, type DragEvent, type FormEvent, type RefObject, type SetStateAction } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronRight,
  CircleHelp,
  Download,
  Eye,
  FileText,
  Folder,
  FolderKanban,
  GitFork,
  Network,
  Plus,
  Tag,
  Trash2,
  Upload,
  X,
  Users,
  WalletCards,
} from 'lucide-react'
import { projectNoteIds } from '../projectUtils'
import { monthKeyOffset } from '../projectUtils'
import type {
  BudgetTaxMode,
  CompletionItem,
  CompletionState,
  Entry,
  Locale,
  Note,
  NoteFinanceKind,
  Project,
  TaggedPerson,
  View,
  Workspace,
} from '../types'

const GraphCanvas = lazy(() => import('../GraphCanvas'))
type GraphCanvasNodes = ComponentProps<typeof GraphCanvas>['nodes']
type GraphCanvasLabels = ComponentProps<typeof GraphCanvas>['labels']

const markdownSanitizeSchema = {
  ...defaultSchema,
  tagNames: [...new Set([
    ...(defaultSchema.tagNames ?? []),
    'abbr', 'article', 'address', 'aside', 'b', 'bdi', 'bdo', 'center', 'cite', 'data',
    'details', 'dfn', 'figcaption', 'figure', 'footer', 'header', 'hgroup', 'i', 'ins',
    'kbd', 'main', 'mark', 'nav', 'q', 'rp', 'rt', 'ruby', 's', 'samp', 'section',
    'small', 'summary', 'time', 'u', 'var', 'wbr',
  ])],
}

interface NoteFinanceDraft {
  kind: NoteFinanceKind
  projectId: string
  label: string
  amount: string
  amountBasis: BudgetTaxMode
  frequency: NonNullable<Entry['frequency']>
  usefulLifeMonths: string
  startMonth: string
  monthlyPayment: string
  annualRate: string
}

interface NotesViewProps {
  selectedNote: Note
  workspace: Workspace
  locale: Locale
  t: Record<string, string>
  folders: string[]
  updateNote: (patch: Partial<Note>) => void
  createProjectFromNote: () => void
  downloadNote: (format: 'markdown' | 'html' | 'pdf') => void
  removeNote: (noteId: string) => void
  isRootFolder: (folder: string) => boolean
  noteUsesFolderColor: (note: Note) => boolean
  noteColorOptions: readonly { value: string; hex: string; english: string; french: string }[]
  vatRate: number
  noteFinanceFormOpen: boolean
  setNoteFinanceFormOpen: Dispatch<SetStateAction<boolean>>
  noteFinanceDraft: NoteFinanceDraft
  setNoteFinanceDraft: Dispatch<SetStateAction<NoteFinanceDraft>>
  addNoteFinanceCommand: (event: FormEvent<HTMLFormElement>) => void
  markdownInput: RefObject<HTMLTextAreaElement | null>
  attachmentDropActive: boolean
  handleNoteDragOver: (event: DragEvent<HTMLDivElement>) => void
  handleAttachmentDrop: (event: DragEvent<HTMLDivElement>) => void
  setAttachmentDropActive: Dispatch<SetStateAction<boolean>>
  updateCompletion: (value: string, cursor: number) => void
  completion: CompletionState | null
  setCompletion: Dispatch<SetStateAction<CompletionState | null>>
  completionItems: CompletionItem[]
  insertCompletion: (item: CompletionItem) => void
  attachmentMessage: string
  markdownOutputPane: RefObject<HTMLElement | null>
  markdownPaneView: 'preview' | 'graph'
  setMarkdownPaneView: Dispatch<SetStateAction<'preview' | 'graph'>>
  selectedMarkdownImage: string
  setSelectedMarkdownImage: Dispatch<SetStateAction<string>>
  markdownImageWidth: (title?: string) => number
  resizeNoteImage: (source: string, width: number) => void
  folderPaths: string[]
  notePreviewMarkdown: (noteId: string, content: string, notes: Note[], folders: string[], projects: Project[], locale: Locale, currency: string) => string
  openLinkedNote: (title: string) => void
  openLinkedFolder: (folderPath: string) => void
  setSelectedProjectId: Dispatch<SetStateAction<string>>
  setView: Dispatch<SetStateAction<View>>
  setSelectedNoteId: Dispatch<SetStateAction<string>>
  setWorkspace: Dispatch<SetStateAction<Workspace>>
  graphNodes: GraphCanvasNodes
  selectedSpaceId: string
  createNote: () => void
  noteInvestmentNeedsProject: boolean
  noteTaggedPeople: TaggedPerson[]
  noteLinks: Note[]
  noteBacklinks: Note[]
  linkedProjects: Project[]
  noteDisplayColor: (note: Note) => string
}

export default function NotesView(props: NotesViewProps) {
  const {
    selectedNote, workspace, locale, t, folders, updateNote, createProjectFromNote, downloadNote,
    removeNote, isRootFolder, noteUsesFolderColor, noteColorOptions, vatRate,
    noteFinanceFormOpen, setNoteFinanceFormOpen, noteFinanceDraft, setNoteFinanceDraft,
    addNoteFinanceCommand, markdownInput, attachmentDropActive, handleNoteDragOver,
    handleAttachmentDrop, setAttachmentDropActive, updateCompletion, completion, setCompletion,
    completionItems, insertCompletion, attachmentMessage, markdownOutputPane, markdownPaneView,
    setMarkdownPaneView, selectedMarkdownImage, setSelectedMarkdownImage, markdownImageWidth,
    resizeNoteImage, folderPaths, notePreviewMarkdown, openLinkedNote, openLinkedFolder,
    setSelectedProjectId, setView, setSelectedNoteId, setWorkspace, graphNodes, selectedSpaceId,
    createNote, noteInvestmentNeedsProject, noteTaggedPeople, noteLinks, noteBacklinks, linkedProjects, noteDisplayColor,
  } = props

  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyVersions, setHistoryVersions] = useState<Array<{ id: string; createdAt: string; title: string; content: string }>>([])

  useEffect(() => {
    if (!historyOpen) return
    let cancelled = false
    setHistoryLoading(true)
    fetch(`/api/notes/${encodeURIComponent(selectedNote.id)}/history?space=${encodeURIComponent(selectedSpaceId)}`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('History unavailable')))
      .then((versions) => { if (!cancelled) setHistoryVersions(versions) })
      .catch(() => { if (!cancelled) setHistoryVersions([]) })
      .finally(() => { if (!cancelled) setHistoryLoading(false) })
    return () => { cancelled = true }
  }, [historyOpen, selectedNote.id, selectedSpaceId])

  return (
    <div className="note-workspace page-enter">
      <div className="document-column">
        <div className="document-toolbar">
          <div className="document-path">
            <span>{selectedNote.filePath ?? selectedNote.folder}</span>
            <ChevronRight size={13} />
            <span>{t.updated} {selectedNote.updated}</span>
          </div>
          <select
            className="folder-select"
            value={selectedNote.folder}
            aria-label={t.moveToFolder}
            onChange={(event) => updateNote({ folder: event.target.value })}
          >
            {Array.from(new Set(['Unfiled', ...folders])).map((folder) => (
              <option value={folder} key={folder}>{folder === 'Unfiled' ? t.unfiled : folder}</option>
            ))}
          </select>
          <div className="document-actions">
            <button type="button" className="secondary-button history-button" onClick={() => setHistoryOpen((open) => !open)}>
              {t.history}
            </button>
            <button className="convert-project-button" onClick={createProjectFromNote}>
              <FolderKanban size={14} />
              {t.toProject}
            </button>
            <label className="export-format-control">
              <Download size={14} aria-hidden="true" />
              <select
                aria-label={t.exportNote}
                value=""
                onChange={(event) => {
                  const format = event.target.value as 'markdown' | 'html' | 'pdf'
                  if (format) downloadNote(format)
                }}
              >
                <option value="">{t.exportNote}</option>
                <option value="markdown">{t.exportMarkdown}</option>
                <option value="html">{t.exportHtml}</option>
                <option value="pdf">{t.exportPdf}</option>
              </select>
            </label>
            <button
              className="icon-button delete-note"
              title={t.remove}
              aria-label={t.remove}
              onClick={() => void removeNote(selectedNote.id)}
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
        {historyOpen && (
          <div className="history-panel" role="dialog" aria-label={t.history}>
            <div className="history-panel-heading">
              <strong>{t.history}</strong>
              <button type="button" className="icon-button mini-icon" aria-label={t.close} onClick={() => setHistoryOpen(false)}><X size={14} /></button>
            </div>
            {historyLoading ? <p className="rail-empty">{t.loading}</p> : historyVersions.length === 0 ? <p className="rail-empty">{t.noHistory}</p> : (
              <div className="history-list">
                {historyVersions.map((version) => (
                  <article className="history-version" key={version.id}>
                    <div><strong>{version.title}</strong><small>{new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(version.createdAt))}</small></div>
                    <pre>{version.content.slice(0, 240)}</pre>
                    <button type="button" className="secondary-button" onClick={async () => {
                      const response = await fetch(`/api/notes/${encodeURIComponent(selectedNote.id)}/history/${encodeURIComponent(version.id)}?space=${encodeURIComponent(selectedSpaceId)}`, { method: 'POST' })
                      if (!response.ok) return
                      const restored = await response.json() as Note
                      setWorkspace((current) => ({ ...current, notes: current.notes.map((note) => note.id === restored.id ? restored : note) }))
                      setHistoryOpen(false)
                    }}>{t.restore}</button>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
        <article className="document">
          <input
            className="title-input"
            value={selectedNote.title}
            onChange={(event) => updateNote({ title: event.target.value })}
            placeholder={t.titlePlaceholder}
            aria-label={t.titlePlaceholder}
          />
          <div className="document-meta">
            {!isRootFolder(selectedNote.folder) && (
              <>
                <span className="document-tag"><Tag size={13} />{selectedNote.folder}</span>
                <span className="meta-separator">·</span>
              </>
            )}
            <span>{t.updated} {selectedNote.updated}</span>
            <label className="note-date-control">
              <CalendarDays size={13} aria-hidden="true" />
              <span>{t.scheduledDate}</span>
              <input
                type="date"
                value={selectedNote.date ?? ''}
                aria-label={t.scheduledDate}
                onChange={(event) => updateNote({ date: event.target.value })}
              />
            </label>
            {!noteUsesFolderColor(selectedNote) && <div className="note-color-picker" role="group" aria-label={t.noteColor}>
              {noteColorOptions.map((option) => {
                const label = locale === 'fr' ? option.french : option.english
                return (
                  <button
                    type="button"
                    className="note-color-option"
                    key={option.value}
                    title={`${t.noteColor}: ${label}`}
                    aria-label={`${t.noteColor}: ${label}`}
                    aria-pressed={selectedNote.color === option.value}
                    onClick={() => updateNote({ color: option.value })}
                  >
                    <span style={{ backgroundColor: option.hex }} />
                  </button>
                )
              })}
            </div>}
          </div>
          <div className={`markdown-workbench${markdownPaneView === 'graph' ? ' markdown-workbench-graph' : ''}`}>
            <section className="markdown-source-pane">
              <div className="markdown-source-toolbar">
                <label className="markdown-pane-label" htmlFor={`markdown-${selectedNote.id}`}>{t.markdown}</label>
                <button
                  type="button"
                  className="note-investment-trigger"
                  aria-expanded={noteFinanceFormOpen}
                  onClick={() => {
                    const linkedProject = workspace.projects.find((project) => projectNoteIds(project).includes(selectedNote.id))
                    const titleProject = workspace.projects.find((project) => project.name.toLocaleLowerCase() === selectedNote.title.toLocaleLowerCase())
                    setNoteFinanceDraft((current) => ({
                      ...current,
                      projectId: linkedProject?.id ?? titleProject?.id ?? '__create_from_note__',
                      startMonth: monthKeyOffset(0),
                    }))
                    setNoteFinanceFormOpen((open) => !open)
                  }}
                >
                  <WalletCards size={13} />
                  {t.financeCommandButton}
                </button>
              </div>
              {noteFinanceFormOpen && (
                <form className="note-investment-form" onSubmit={addNoteFinanceCommand}>
                  <label>
                    <span>{t.financeCommandType}</span>
                    <select value={noteFinanceDraft.kind} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, kind: event.target.value as NoteFinanceKind }))}>
                      <option value="revenue">{t.financeRevenue}</option>
                      <option value="expense">{t.financeExpense}</option>
                      <option value="investment">{t.financeInvestment}</option>
                      <option value="debt">{t.financeLiability}</option>
                    </select>
                  </label>
                  <label>
                    <span>{t.investmentProject}</span>
                    <select value={noteFinanceDraft.projectId} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, projectId: event.target.value }))} required>
                      {!workspace.projects.some((project) => project.name.toLocaleLowerCase() === selectedNote.title.toLocaleLowerCase()) && (
                        <option value="__create_from_note__">{t.investmentCreateProject}: {selectedNote.title || t.untitled}</option>
                      )}
                      {workspace.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                    </select>
                  </label>
                  <label><span>{t.financeCommandLabel}</span><input value={noteFinanceDraft.label} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, label: event.target.value }))} required /></label>
                  <label><span>{noteFinanceDraft.kind === 'investment' ? t.investmentAmount : noteFinanceDraft.kind === 'debt' ? t.budgetDebtBalance : t.amount}</span><input type="number" min="0.01" step="0.01" value={noteFinanceDraft.amount} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, amount: event.target.value }))} required /></label>
                  {noteFinanceDraft.kind !== 'debt' && <label>
                    <span>{t.budgetTaxBasis}</span>
                    <select value={noteFinanceDraft.amountBasis} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, amountBasis: event.target.value as BudgetTaxMode }))}>
                      <option value="ht">{t.budgetHt}</option>
                      <option value="ttc">{t.budgetTtc} ({vatRate}%)</option>
                    </select>
                  </label>}
                  {(noteFinanceDraft.kind === 'expense' || noteFinanceDraft.kind === 'revenue') && <label>
                    <span>{t.frequency}</span>
                    <select value={noteFinanceDraft.frequency} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, frequency: event.target.value as NonNullable<Entry['frequency']> }))}>
                      <option value="one-time">{t.oneTime}</option>
                      <option value="monthly">{t.monthly}</option>
                      <option value="annual">{t.annual}</option>
                    </select>
                  </label>}
                  {noteFinanceDraft.kind === 'investment' && <>
                    <label><span>{t.usefulLife}</span><input type="number" min="1" step="1" value={noteFinanceDraft.usefulLifeMonths} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, usefulLifeMonths: event.target.value }))} required /></label>
                    <label><span>{t.investmentStart}</span><input type="month" value={noteFinanceDraft.startMonth} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, startMonth: event.target.value }))} required /></label>
                  </>}
                  {noteFinanceDraft.kind === 'debt' && <>
                    <label><span>{t.budgetDebtPayment}</span><input type="number" min="0" step="0.01" value={noteFinanceDraft.monthlyPayment} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, monthlyPayment: event.target.value }))} /></label>
                    <label><span>{t.budgetDebtRate}</span><input type="number" min="0" step="0.01" value={noteFinanceDraft.annualRate} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, annualRate: event.target.value }))} /></label>
                  </>}
                  <div className="note-investment-form-actions">
                    <button className="secondary-button" type="button" onClick={() => setNoteFinanceFormOpen(false)}>{t.cancel}</button>
                    <button className="primary-button" type="submit"><Plus size={14} />{t.financeCommandSubmit}</button>
                  </div>
                </form>
              )}
              <div
                className={`markdown-input-wrap${attachmentDropActive ? ' markdown-input-wrap-drop-active' : ''}`}
                onDragEnter={handleNoteDragOver}
                onDragOver={handleNoteDragOver}
                onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setAttachmentDropActive(false) }}
                onDrop={handleAttachmentDrop}
              >
                <textarea
                  ref={markdownInput}
                  id={`markdown-${selectedNote.id}`}
                  className="markdown-input"
                  value={selectedNote.content}
                  onChange={(event) => { updateNote({ content: event.target.value }); updateCompletion(event.target.value, event.target.selectionStart) }}
                  onClick={(event) => updateCompletion(event.currentTarget.value, event.currentTarget.selectionStart)}
                  onKeyUp={(event) => { if (!['ArrowUp', 'ArrowDown', 'Enter', 'Escape'].includes(event.key)) updateCompletion(event.currentTarget.value, event.currentTarget.selectionStart) }}
                  onKeyDown={(event) => {
                    if (!completion || !completionItems.length) return
                    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                      event.preventDefault()
                      const direction = event.key === 'ArrowDown' ? 1 : -1
                      setCompletion({ ...completion, selectedIndex: (completion.selectedIndex + direction + completionItems.length) % completionItems.length })
                    } else if (event.key === 'Enter') {
                      event.preventDefault()
                      insertCompletion(completionItems[completion.selectedIndex])
                    } else if (event.key === 'Escape') setCompletion(null)
                  }}
                  onBlur={() => setCompletion(null)}
                  aria-autocomplete="list"
                  aria-controls={completion && completionItems.length ? 'markdown-completions' : undefined}
                  aria-activedescendant={completionItems[completion?.selectedIndex ?? -1] ? `completion-${completionItems[completion?.selectedIndex ?? 0].id}` : undefined}
                  placeholder={t.contentPlaceholder}
                  aria-label={t.contentPlaceholder}
                  spellCheck
                />
                {attachmentDropActive && <div className="markdown-drop-overlay" aria-hidden="true"><Upload size={19} /><span>{locale === 'fr' ? 'Déposez les images ou documents' : 'Drop images or documents'}</span></div>}
                {completion && completionItems.length > 0 && (
                  <div className={`markdown-completions${completion.kind === 'finance' ? ' markdown-completions-finance' : ''}`} id="markdown-completions" role="listbox" aria-label={completion.kind === 'person' ? t.peopleSuggestions : completion.kind === 'finance' ? t.financeCommands : t.noteSuggestions}>
                    <span className="markdown-completions-heading">{completion.kind === 'person' ? t.peopleSuggestions : completion.kind === 'finance' ? t.financeCommands : t.noteSuggestions}</span>
                    {completionItems.map((item, index) => (
                      <button
                        type="button"
                        id={`completion-${item.id}`}
                        className={`markdown-completion-option${completion.selectedIndex === index ? ' is-active' : ''}`}
                        key={item.id}
                        role="option"
                        aria-selected={completion.selectedIndex === index}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => insertCompletion(item)}
                      >
                        {completion.kind === 'person' ? <Users size={14} /> : completion.kind === 'finance' ? <WalletCards size={14} /> : item.kind === 'folder' ? <Folder size={14} /> : <FileText size={14} />}
                        <span>{item.label}</span><small>{item.detail}</small>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {attachmentMessage && <p className="attachment-status" role="status">{attachmentMessage}</p>}
            </section>
            <section ref={markdownOutputPane} className="markdown-output-pane" aria-live="polite">
              <div className="markdown-output-toolbar">
                <span className="markdown-pane-label">{markdownPaneView === 'graph' ? t.graph : t.livePreview}</span>
                <div className="markdown-view-switch" role="group" aria-label={locale === 'fr' ? 'Affichage du panneau' : 'Panel view'}>
                  <button type="button" className={`markdown-view-option${markdownPaneView === 'preview' ? ' is-active' : ''}`} aria-pressed={markdownPaneView === 'preview'} onClick={() => setMarkdownPaneView('preview')}><Eye size={13} />{t.livePreview}</button>
                  <button type="button" className={`markdown-view-option${markdownPaneView === 'graph' ? ' is-active' : ''}`} aria-pressed={markdownPaneView === 'graph'} onClick={() => setMarkdownPaneView('graph')}><Network size={13} />{t.graph}</button>
                </div>
              </div>
              {markdownPaneView === 'preview' ? <div className="markdown-preview">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeRaw, [rehypeSanitize, markdownSanitizeSchema]]}
                  components={{
                    a: ({ href, children }) => href?.startsWith('https://crossvia.local/note/') ? (
                      <a href={href} onClick={(event) => { event.preventDefault(); openLinkedNote(decodeURIComponent(href.slice('https://crossvia.local/note/'.length))) }}><FileText size={13} aria-hidden="true" />{children}</a>
                    ) : href?.startsWith('https://crossvia.local/team/') ? (
                      <a href={href} onClick={(event) => { event.preventDefault(); const projectId = decodeURIComponent(href.slice('https://crossvia.local/team/'.length).split('/')[0]); if (!workspace.projects.some((project) => project.id === projectId)) return; setSelectedProjectId(projectId); setView('projects') }}><Folder size={13} aria-hidden="true" />{children}</a>
                    ) : href?.startsWith('https://crossvia.local/folder/') ? (
                      <a href={href} onClick={(event) => { event.preventDefault(); openLinkedFolder(decodeURIComponent(href.slice('https://crossvia.local/folder/'.length))) }}>{children}</a>
                    ) : <a href={href} target="_blank" rel="noreferrer">{children}</a>,
                    img: ({ src, alt, title }) => {
                      if (!src) return null
                      const imageKey = `${selectedNote.id}:${src}`
                      const isSelected = selectedMarkdownImage === imageKey
                      const width = markdownImageWidth(title)
                      return (
                        <span className={`markdown-image-attachment${isSelected ? ' is-selected' : ''}`}>
                          <button type="button" className="markdown-image-select" aria-label={locale === 'fr' ? `Modifier la taille de l’image ${alt || ''}` : `Change image size ${alt || ''}`} aria-pressed={isSelected} onClick={() => setSelectedMarkdownImage(isSelected ? '' : imageKey)}>
                            <img src={src} alt={alt || ''} loading="lazy" style={width === 100 ? undefined : { width: `${width}%` }} />
                          </button>
                          {isSelected && <span className="markdown-image-size-controls" role="group" aria-label={locale === 'fr' ? 'Taille de l’image' : 'Image size'}>
                            <span>{locale === 'fr' ? 'Taille' : 'Size'}</span>
                            {[25, 50, 75, 100].map((imageWidth) => <button type="button" key={imageWidth} aria-pressed={width === imageWidth} onClick={() => resizeNoteImage(src, imageWidth)}>{imageWidth}%</button>)}
                          </span>}
                        </span>
                      )
                    },
                  }}
                >
                  {notePreviewMarkdown(selectedNote.id, selectedNote.content, workspace.notes, folderPaths, workspace.projects, locale, workspace.settings.currency)}
                </ReactMarkdown>
              </div> : <Suspense fallback={<div className="graph-loading" />}><GraphCanvas
                compact
                nodes={graphNodes}
                selectedNoteId={selectedNote.id}
                labels={t as GraphCanvasLabels}
                key={`${selectedSpaceId}-markdown-graph`}
                spaceId={selectedSpaceId}
                onSelectNote={setSelectedNoteId}
                onSelectTeamMember={(projectId) => { setSelectedProjectId(projectId); setView('projects') }}
                onMoveNode={(id, point) => setWorkspace((current) => ({ ...current, graphPositions: { ...current.graphPositions, [id]: point } }))}
                onResetPositions={() => setWorkspace((current) => ({ ...current, graphPositions: {} }))}
                onCreateNote={() => void createNote()}
              /></Suspense>}
              {noteInvestmentNeedsProject && <p className="finance-command-hint" role="status">{t.financeProjectHint}</p>}
            </section>
          </div>
        </article>
        <div className="document-footer">
          <span><Check size={14} />{t.saved}</span>
          <div className="document-footer-summary">
            <span>{selectedNote.content.trim().split(/\s+/).filter(Boolean).length}{' '}{t.word}</span>
            {noteTaggedPeople.length > 0 && (
              <div className="document-tagged-people" aria-label={t.taggedPeople}>
                {noteTaggedPeople.map((person) => (
                  <button
                    type="button"
                    className="document-tagged-person"
                    key={person.id}
                    title={`${person.name} · ${person.details.role} · ${person.project.name}`}
                    aria-label={`${person.name}, ${person.details.role}, ${person.project.name}`}
                    onClick={() => { setSelectedProjectId(person.project.id); setView('projects') }}
                  >
                    <Users size={12} /><span><strong>{person.name}</strong><small>{person.details.role} · {person.project.name}</small></span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <aside className="context-rail">
        <div className="rail-heading"><h2>{t.connections}</h2><span className="rail-count">{noteLinks.length}</span></div>
        {noteLinks.length ? <div className="connection-list">
          {noteLinks.map((note) => (
            <button key={note.id} className="connection-card" onClick={() => openLinkedNote(note.title)}>
              <span className={`connection-mark mark-${note.color}`} style={{ color: noteDisplayColor(note), backgroundColor: `${noteDisplayColor(note)}22` }}><GitFork size={15} /></span>
              <span className="connection-copy"><strong>{note.title}</strong><small>{note.folder}</small></span><ChevronRight size={15} />
            </button>
          ))}
        </div> : <p className="rail-empty">{t.noConnections}</p>}
        {noteBacklinks.length > 0 && <>
          <div className="rail-heading related-project-heading"><h2>{t.backlinks}</h2><span className="rail-count">{noteBacklinks.length}</span></div>
          <div className="connection-list">
            {noteBacklinks.map((note) => (
              <button key={note.id} className="connection-card" onClick={() => openLinkedNote(note.title)}>
                <span className={`connection-mark mark-${note.color}`} style={{ color: noteDisplayColor(note), backgroundColor: `${noteDisplayColor(note)}22` }}><GitFork size={15} /></span>
                <span className="connection-copy"><strong>{note.title}</strong><small>{note.folder}</small></span><ChevronRight size={15} />
              </button>
            ))}
          </div>
        </>}
        {linkedProjects.length > 0 && <>
          <div className="rail-heading related-project-heading"><h2>{t.linkedProjects}</h2><span className="rail-count">{linkedProjects.length}</span></div>
          <div className="connection-list">
            {linkedProjects.map((project) => (
              <button key={project.id} className="connection-card" onClick={() => { setSelectedProjectId(project.id); setView('projects') }}>
                <span className="connection-mark project-connection-mark">{project.icon ?? '📁'}</span>
                <span className="connection-copy"><strong>{project.name}</strong><small>{t.openProject}</small></span><ChevronRight size={15} />
              </button>
            ))}
          </div>
        </>}
        <button
          className="open-graph-link"
          onClick={() => { setMarkdownPaneView('graph'); requestAnimationFrame(() => markdownOutputPane.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }}
        ><Network size={15} />{t.graph}<ArrowUpRight size={14} /></button>
        <div className="rail-tip"><CircleHelp size={15} /><span>{t.startHere}</span></div>
      </aside>
    </div>
  )
}
