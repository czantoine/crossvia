import { ArrowUpRight, Folder, Network } from 'lucide-react'
import type { Note, Workspace } from '../types'

export type StatisticsLabels = Record<string, string>

interface StatisticsViewProps {
  workspace: Workspace
  folderPaths: string[]
  statisticsLinks: Map<string, { source: Note; target: Note }>
  mostConnectedNotes: Array<{ note: Note; connections: number }>
  folderStatistics: Array<{ folderPath: string; depth: number; noteCount: number }>
  rootNoteCount: number
  connectedNoteCount: number
  maxNoteConnections: number
  t: StatisticsLabels
  folderColor: (folder: string) => string
  onOpenNote: (noteId: string) => void
  onOpenGraph: () => void
}

export default function StatisticsView({
  workspace,
  folderPaths,
  statisticsLinks,
  mostConnectedNotes,
  folderStatistics,
  rootNoteCount,
  connectedNoteCount,
  maxNoteConnections,
  t,
  folderColor,
  onOpenNote,
  onOpenGraph,
}: StatisticsViewProps) {
  return (
    <section className="statistics-page page-enter">
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">{t.statisticsEyebrow}</p>
          <h1>{t.statistics}</h1>
          <p className="page-subtitle">{workspace.workspaceName}</p>
        </div>
      </div>
      <div className="statistics-summary">
        <div className="statistics-metric"><span>{t.notes}</span><strong>{workspace.notes.length}</strong></div>
        <div className="statistics-metric"><span>{t.statisticsNoteLinks}</span><strong>{statisticsLinks.size}</strong></div>
        <div className="statistics-metric"><span>{t.statisticsFolders}</span><strong>{folderPaths.length}</strong></div>
        <div className="statistics-metric statistics-linked-metric">
          <span>{t.statisticsLinkedNotes}</span>
          <strong>{connectedNoteCount}</strong>
          <div className="statistics-coverage" role="meter" aria-label={t.statisticsLinkedNotes} aria-valuemin={0} aria-valuemax={Math.max(1, workspace.notes.length)} aria-valuenow={connectedNoteCount}>
            <span style={{ width: `${workspace.notes.length ? connectedNoteCount / workspace.notes.length * 100 : 0}%` }} />
          </div>
        </div>
      </div>
      <div className="statistics-grid">
        <section className="statistics-section">
          <div className="statistics-section-heading">
            <h2>{t.statisticsTopConnected}</h2>
            <span>{mostConnectedNotes.length}</span>
          </div>
          {mostConnectedNotes.length ? mostConnectedNotes.map((entry) => (
            <button
              type="button"
              className="statistics-note-row"
              key={entry.note.id}
              onClick={() => onOpenNote(entry.note.id)}
            >
              <span className="statistics-note-title">{entry.note.title}</span>
              <span className="statistics-note-count">{entry.connections} {entry.connections === 1 ? t.statisticsLinkSingular : t.statisticsLinks}</span>
              <span className="statistics-note-bar" aria-hidden="true"><span style={{ width: `${maxNoteConnections ? entry.connections / maxNoteConnections * 100 : 0}%` }} /></span>
            </button>
          )) : (
            <div className="statistics-empty-state">
              <p>{t.statisticsNoConnected}</p>
              <button type="button" className="statistics-empty-action" onClick={onOpenGraph}>
                <Network size={14} />{t.statisticsOpenGraph}<ArrowUpRight size={13} />
              </button>
            </div>
          )}
        </section>
        <section className="statistics-section">
          <div className="statistics-section-heading">
            <h2>{t.statisticsFolderBreakdown}</h2>
            <span>{folderPaths.length}</span>
          </div>
          {rootNoteCount > 0 && (
            <div className="statistics-folder-row">
              <span className="statistics-folder-name"><Folder size={14} style={{ color: folderColor('Unfiled') }} />{t.unfiled}</span>
              <span className="statistics-folder-count">{rootNoteCount} {rootNoteCount === 1 ? t.statisticsNoteSingular : t.notes}</span>
              <div className="statistics-bar"><span style={{ width: `${Math.max(5, rootNoteCount / Math.max(rootNoteCount, ...folderStatistics.map((folder) => folder.noteCount), 1) * 100)}%`, backgroundColor: folderColor('Unfiled') }} /></div>
            </div>
          )}
          {folderStatistics.length ? folderStatistics.map((folder) => (
            <div className="statistics-folder-row" key={folder.folderPath}>
              <span className="statistics-folder-name" style={{ paddingLeft: `${Math.min(folder.depth - 1, 4) * 12}px` }}>
                <Folder size={14} style={{ color: folderColor(folder.folderPath) }} />{folder.folderPath}
              </span>
              <span className="statistics-folder-count">{folder.noteCount} {folder.noteCount === 1 ? t.statisticsNoteSingular : t.notes}</span>
              <div className="statistics-bar"><span style={{ width: `${folder.noteCount ? Math.max(5, folder.noteCount / Math.max(rootNoteCount, ...folderStatistics.map((item) => item.noteCount), 1) * 100) : 0}%`, backgroundColor: folderColor(folder.folderPath) }} /></div>
            </div>
          )) : rootNoteCount === 0 && <p className="statistics-empty">{t.statisticsNoFolders}</p>}
        </section>
      </div>
    </section>
  )
}
