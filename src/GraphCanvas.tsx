import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { LocateFixed, Maximize2, Minimize2, Pause, Play, Plus, RotateCcw, Search, SlidersHorizontal, X, ZoomIn, ZoomOut } from 'lucide-react'

type Point = { x: number; y: number }
type GraphNode = Point & { id: string; title: string; folder: string; content: string; color: string; filePath?: string; kind?: 'note' | 'team'; projectId?: string }
type GraphGroup = { id: string; name: string; query: string; color: string }
type ForceSettings = { center: number; repulsion: number; link: number; distance: number }
const defaultForces: ForceSettings = { center: 0.52, repulsion: 12.65, link: 0.69, distance: 30 }
type GraphLabels = {
  graph: string
  graphEyebrow: string
  notesCount: string
  linksCount: string
  newNote: string
  workspace: string
  graphHint: string
  selectedPage: string
  linkedPage: string
  graphDescription: string
  zoomIn: string
  zoomOut: string
  resetGraph: string
  refreshGraph: string
  filterNotes: string
  filterPlaceholder: string
  playTimeline: string
  pauseTimeline: string
  resetTimeline: string
  fullscreen: string
  exitFullscreen: string
  filters: string
  resetFilters: string
  closeFilters: string
  keywords: string
  attachments: string
  collaborators: string
  noGraphResults: string
  orphans: string
  showAllNotes: string
  groups: string
  newGroup: string
  removeGroup: string
  groupName: string
  groupQuery: string
  display: string
  arrows: string
  textFade: string
  nodeSize: string
  linkThickness: string
  animateGraph: string
  forces: string
  centralForce: string
  repulsionForce: string
  linkForce: string
  linkDistance: string
}

type GraphCanvasProps = {
  nodes: GraphNode[]
  spaceId: string
  selectedNoteId?: string
  labels: GraphLabels
  onSelectNote: (id: string) => void
  onSelectTeamMember: (projectId: string) => void
  onMoveNode: (id: string, point: Point) => void
  onResetPositions: () => void
  onCreateNote: () => void
}

type DragState = {
  kind: 'pan' | 'node'
  start: Point
  origin: Point
  nodeId?: string
  lastPoint?: Point
  moved: boolean
}

const width = 900
const height = 600
const groupsStorageKey = (spaceId: string) => `crossvia-graph-groups:${spaceId}`

function readSavedGroups(spaceId: string): GraphGroup[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(groupsStorageKey(spaceId)) ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.filter((value): value is GraphGroup => {
      if (!value || typeof value !== 'object') return false
      const group = value as Partial<GraphGroup>
      return typeof group.id === 'string'
        && typeof group.name === 'string'
        && typeof group.query === 'string'
        && typeof group.color === 'string'
        && /^#[0-9a-f]{6}$/i.test(group.color)
    })
  } catch {
    return []
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function resolveNodeReference(reference: string, nodes: GraphNode[]) {
  const rawTarget = reference.split('|')[0].split('#')[0].trim().replace(/\\/g, '/')
  let target = rawTarget
  try {
    target = decodeURIComponent(rawTarget)
  } catch {
    target = rawTarget
  }
  const normalized = target.replace(/\.md$/i, '').toLocaleLowerCase()
  const basename = normalized.split('/').pop()?.replace(/[-_]+/g, ' ') ?? normalized
  return nodes.find((node) => node.id === target)
    ?? nodes.find((node) => node.filePath?.replace(/\\/g, '/').replace(/\.md$/i, '').toLocaleLowerCase() === normalized)
    ?? nodes.find((node) => node.title.toLocaleLowerCase() === normalized)
    ?? nodes.find((node) => node.title.toLocaleLowerCase() === basename)
}

export default function GraphCanvas({
  nodes,
  spaceId,
  selectedNoteId,
  labels,
  onSelectNote,
    onSelectTeamMember,
  onMoveNode,
  onResetPositions,
  onCreateNote,
}: GraphCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const animationFrameRef = useRef<number | null>(null)
  const suppressClickUntilRef = useRef(0)
  const wheelHandlerRef = useRef<(event: globalThis.WheelEvent) => void>(() => undefined)
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [dragging, setDragging] = useState(false)
  const [positionOverrides, setPositionOverrides] = useState<Record<string, Point>>({})
  const [filter, setFilter] = useState('')
  const [showFilterPanel, setShowFilterPanel] = useState(false)
  const [keywordOnly, setKeywordOnly] = useState(false)
  const [attachmentOnly, setAttachmentOnly] = useState(false)
  const [showCollaborators, setShowCollaborators] = useState(true)
  const [showOrphans, setShowOrphans] = useState(true)
  const [showArrows, setShowArrows] = useState(true)
  const [textFade, setTextFade] = useState(-1.1)
  const [nodeScale, setNodeScale] = useState(1)
  const [linkWidth, setLinkWidth] = useState(2.4)
  const [forces, setForces] = useState<ForceSettings>(defaultForces)
  const [groups, setGroups] = useState<GraphGroup[]>(() => readSavedGroups(spaceId))
  const [playing, setPlaying] = useState(false)
  const [timelineActive, setTimelineActive] = useState(false)
  const [timelineStep, setTimelineStep] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    try {
      window.localStorage.setItem(groupsStorageKey(spaceId), JSON.stringify(groups))
    } catch {
      // Graph groups remain usable if browser storage is unavailable.
    }
  }, [groups, spaceId])

  useEffect(() => {
    const updateFullscreen = () => setFullscreen(document.fullscreenElement === canvasRef.current)
    document.addEventListener('fullscreenchange', updateFullscreen)
    return () => document.removeEventListener('fullscreenchange', updateFullscreen)
  }, [])

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const handleNativeWheel = (event: globalThis.WheelEvent) => wheelHandlerRef.current(event)
    svg.addEventListener('wheel', handleNativeWheel, { passive: false })
    return () => svg.removeEventListener('wheel', handleNativeWheel)
  }, [])

  useEffect(() => () => {
    if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current)
  }, [])

  const edgePairs = new Map<string, { id: string; source: GraphNode; target: GraphNode; bidirectional: boolean }>()
  const directedPairs = new Set<string>()
  nodes.forEach((source) => {
    const linkedTitles = Array.from(source.content.matchAll(/\[\[([^\]]+)\]\]/g), (match) => match[1])
    linkedTitles.forEach((title) => {
      const target = resolveNodeReference(title, nodes)
      if (!target || target.id === source.id) return
      const direction = `${source.id}->${target.id}`
      if (directedPairs.has(direction)) return
      directedPairs.add(direction)
      const id = [source.id, target.id].sort().join('::')
      const existing = edgePairs.get(id)
      if (existing) {
        existing.bidirectional = true
        return
      }
      edgePairs.set(id, { id, source, target, bidirectional: false })
    })
  })
  const allEdges = Array.from(edgePairs.values())
  const connectedIds = new Set(allEdges
    .filter((edge) => showCollaborators || (edge.source.kind !== 'team' && edge.target.kind !== 'team'))
    .flatMap((edge) => [edge.source.id, edge.target.id]))
  const normalizedFilter = filter.toLocaleLowerCase().trim()
  const filteredNodes = nodes.filter((node) => {
    const searchable = `${node.title} ${node.folder} ${node.content}`.toLocaleLowerCase()
    const hasKeywords = /(^|\s)#[\p{L}\p{N}_-]+/u.test(node.content)
    const hasAttachments = /!\[\[[^\]]+\]\]|!\[[^\]]*\]\([^)]*\)|\[\[[^\]]+\.(?:png|jpe?g|gif|webp|svg|pdf|mp3|mp4)\]\]/i.test(node.content)
    return (!normalizedFilter || searchable.includes(normalizedFilter))
      && (!keywordOnly || hasKeywords)
      && (!attachmentOnly || hasAttachments)
      && (showCollaborators || node.kind !== 'team')
      && (showOrphans || connectedIds.has(node.id))
  })
  const visibleNodes = timelineActive ? filteredNodes.slice(0, timelineStep) : filteredNodes

  const positionOf = (node: GraphNode) =>
    positionOverrides[node.id] ?? { x: node.x, y: node.y }
  const visibleIds = new Set(visibleNodes.map((node) => node.id))
  const edges = allEdges.filter((edge) => visibleIds.has(edge.source.id) && visibleIds.has(edge.target.id))

  function resetPositions() {
    if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current)
    animationFrameRef.current = null
    setPositionOverrides({})
    onResetPositions()
  }

  function resetFilters() {
    setFilter('')
    setKeywordOnly(false)
    setAttachmentOnly(false)
    setShowCollaborators(true)
    setShowOrphans(true)
    setShowArrows(true)
    setTextFade(-1.1)
    setNodeScale(1)
    setLinkWidth(2.4)
    setForces(defaultForces)
    setGroups([])
    resetTimeline()
  }

  function addGroup() {
    setGroups((current) => [...current, {
      id: `group-${Date.now()}`,
      name: `${labels.newGroup} ${current.length + 1}`,
      query: filter.trim() || nodes.find((node) => node.id === selectedNoteId)?.title || nodes[0]?.title || '',
      color: ['#a879f5', '#55a98b', '#d48569', '#668ed0'][current.length % 4],
    }])
  }

  function updateGroup(groupId: string, patch: Partial<GraphGroup>) {
    setGroups((current) => current.map((group) => group.id === groupId ? { ...group, ...patch } : group))
  }

  function groupColorFor(node: GraphNode) {
    const searchable = `${node.title} ${node.folder} ${node.content}`.toLocaleLowerCase()
    return groups.find((group) => group.query.trim() && searchable.includes(group.query.toLocaleLowerCase().trim()))?.color
  }

  function updateForce(key: keyof ForceSettings, value: number) {
    setForces((current) => ({ ...current, [key]: value }))
  }

  function animateGraph() {
    const animatedNodes = filteredNodes.slice(0, 300)
    if (animatedNodes.length < 2) return
    if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current)
    const points = new Map(animatedNodes.map((node) => [node.id, { ...positionOf(node) }]))
    const velocities = new Map(animatedNodes.map((node) => [node.id, { x: 0, y: 0 }]))
    const activeEdges = allEdges.filter((edge) => points.has(edge.source.id) && points.has(edge.target.id))
    for (let iteration = 0; iteration < 160; iteration += 1) {
      const forcesById = new Map(animatedNodes.map((node) => [node.id, { x: (width / 2 - (points.get(node.id)?.x ?? width / 2)) * forces.center * 0.0007, y: (height / 2 - (points.get(node.id)?.y ?? height / 2)) * forces.center * 0.0007 }]))
      for (let left = 0; left < animatedNodes.length; left += 1) {
        for (let right = left + 1; right < animatedNodes.length; right += 1) {
          const first = animatedNodes[left]
          const second = animatedNodes[right]
          const firstPoint = points.get(first.id) as Point
          const secondPoint = points.get(second.id) as Point
          const dx = firstPoint.x - secondPoint.x || 0.01
          const dy = firstPoint.y - secondPoint.y || 0.01
          const distance = Math.hypot(dx, dy) || 1
          const strength = forces.repulsion * 0.3 / distance
          const firstForce = forcesById.get(first.id) as Point
          const secondForce = forcesById.get(second.id) as Point
          firstForce.x += (dx / distance) * strength
          firstForce.y += (dy / distance) * strength
          secondForce.x -= (dx / distance) * strength
          secondForce.y -= (dy / distance) * strength
        }
      }
      for (const edge of activeEdges) {
        const source = points.get(edge.source.id) as Point
        const target = points.get(edge.target.id) as Point
        const dx = target.x - source.x
        const dy = target.y - source.y
        const distance = Math.hypot(dx, dy) || 1
        const strength = (distance - forces.distance * 4) * forces.link * 0.0018
        const sourceForce = forcesById.get(edge.source.id) as Point
        const targetForce = forcesById.get(edge.target.id) as Point
        sourceForce.x += (dx / distance) * strength
        sourceForce.y += (dy / distance) * strength
        targetForce.x -= (dx / distance) * strength
        targetForce.y -= (dy / distance) * strength
      }
      for (const node of animatedNodes) {
        const velocity = velocities.get(node.id) as Point
        const force = forcesById.get(node.id) as Point
        velocity.x = (velocity.x + force.x) * 0.86
        velocity.y = (velocity.y + force.y) * 0.86
        const speed = Math.hypot(velocity.x, velocity.y)
        if (speed > 10) {
          velocity.x = velocity.x / speed * 10
          velocity.y = velocity.y / speed * 10
        }
        const point = points.get(node.id) as Point
        point.x = clamp(point.x + velocity.x, 35, width - 35)
        point.y = clamp(point.y + velocity.y, 35, height - 50)
      }
    }
    const origins = new Map(animatedNodes.map((node) => [node.id, positionOf(node)]))
    const targets = new Map(points)
    const startTime = performance.now()
    const animateFrame = (time: number) => {
      const progress = clamp((time - startTime) / 850, 0, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = Object.fromEntries(animatedNodes.map((node) => {
        const origin = origins.get(node.id) as Point
        const target = targets.get(node.id) as Point
        return [node.id, { x: origin.x + (target.x - origin.x) * eased, y: origin.y + (target.y - origin.y) * eased }]
      }))
      setPositionOverrides((previous) => ({ ...previous, ...current }))
      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(animateFrame)
        return
      }
      animationFrameRef.current = null
      Object.entries(current).forEach(([id, point]) => onMoveNode(id, point))
    }
    animationFrameRef.current = requestAnimationFrame(animateFrame)
  }

  useEffect(() => {
    if (!playing) return
    if (timelineStep >= filteredNodes.length) {
      setPlaying(false)
      setTimelineActive(false)
      return
    }
    const timer = window.setTimeout(() => setTimelineStep((step) => step + 1), 700)
    return () => window.clearTimeout(timer)
  }, [playing, timelineStep, filteredNodes.length])

  function svgPoint(clientX: number, clientY: number): Point {
    const svg = svgRef.current
    const matrix = svg?.getScreenCTM()
    if (!svg || !matrix) return { x: 0, y: 0 }
    const point = svg.createSVGPoint()
    point.x = clientX
    point.y = clientY
    const transformed = point.matrixTransform(matrix.inverse())
    return { x: transformed.x, y: transformed.y }
  }

  function beginPan(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 || (event.target as Element).closest('.graph-node')) return
    const point = svgPoint(event.clientX, event.clientY)
    dragRef.current = { kind: 'pan', start: point, origin: pan, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  function beginNodeDrag(event: PointerEvent<SVGGElement>, node: GraphNode) {
    event.stopPropagation()
    if (event.button !== 0) return
    const point = svgPoint(event.clientX, event.clientY)
    const origin = positionOf(node)
    dragRef.current = { kind: 'node', nodeId: node.id, start: point, origin, lastPoint: origin, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  function movePointer(event: PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current
    if (!drag) return
    const point = svgPoint(event.clientX, event.clientY)
    const dx = point.x - drag.start.x
    const dy = point.y - drag.start.y
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true

    if (drag.kind === 'pan') {
      setPan({ x: drag.origin.x + dx, y: drag.origin.y + dy })
      return
    }

    const nextPoint = {
      x: clamp(drag.origin.x + dx / zoom, 35, width - 35),
      y: clamp(drag.origin.y + dy / zoom, 35, height - 50),
    }
    drag.lastPoint = nextPoint
    setPositionOverrides((current) => ({ ...current, [drag.nodeId as string]: nextPoint }))
  }

  function endPointer(event: PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current
    if (drag?.kind === 'node' && drag.moved && drag.nodeId && drag.lastPoint) {
      onMoveNode(drag.nodeId, drag.lastPoint)
    }
    if (drag?.kind === 'node' && drag.moved) suppressClickUntilRef.current = Date.now() + 300
    dragRef.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  function zoomAt(factor: number, point: Point = { x: width / 2, y: height / 2 }) {
    const nextZoom = clamp(zoom * factor, 0.45, 2.5)
    const ratio = nextZoom / zoom
    setPan((current) => ({
      x: point.x - (point.x - current.x) * ratio,
      y: point.y - (point.y - current.y) * ratio,
    }))
    setZoom(nextZoom)
  }

  wheelHandlerRef.current = (event) => {
    event.preventDefault()
    const point = svgPoint(event.clientX, event.clientY)
    zoomAt(event.deltaY < 0 ? 1.1 : 0.91, point)
  }

  function resetView() {
    setPan({ x: 0, y: 0 })
    setZoom(1)
    resetPositions()
  }

  function refreshGraph() {
    resetTimeline()
    setPan({ x: 0, y: 0 })
    setZoom(1)
    animateGraph()
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement === canvasRef.current) {
      await document.exitFullscreen()
    } else {
      await canvasRef.current?.requestFullscreen()
    }
  }

  function startTimeline() {
    if (timelineStep >= filteredNodes.length) setTimelineStep(0)
    setTimelineActive(true)
    setPlaying(true)
  }

  function resetTimeline() {
    setPlaying(false)
    setTimelineActive(false)
    setTimelineStep(0)
  }

  return (
    <section className="graph-page page-enter">
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">{labels.graphEyebrow}</p>
          <h1>{labels.graph}</h1>
          <p className="page-subtitle">
            {visibleNodes.filter((node) => node.kind !== 'team').length} {labels.notesCount} <span>·</span> {edges.length} {labels.linksCount}
          </p>
        </div>
        <button className="secondary-button" onClick={onCreateNote}>
          <Plus size={16} /> {labels.newNote}
        </button>
      </div>
      <div className={`graph-workspace ${showFilterPanel ? '' : 'graph-workspace-wide'}`}>
        {showFilterPanel && (
          <aside className="graph-filter-panel">
            <div className="graph-filter-panel-header">
              <strong>{labels.filters}</strong>
              <span className="graph-match-count">{visibleNodes.filter((node) => node.kind !== 'team').length}/{nodes.filter((node) => node.kind !== 'team').length}</span>
              <button type="button" className="icon-button" title={labels.resetFilters} aria-label={labels.resetFilters} onClick={resetFilters}><RotateCcw size={17} /></button>
              <button type="button" className="icon-button" title={labels.closeFilters} aria-label={labels.closeFilters} onClick={() => setShowFilterPanel(false)}><X size={18} /></button>
            </div>
            <label className="graph-filter-search">
              <Search size={17} />
              <input value={filter} onChange={(event) => { setFilter(event.target.value); resetTimeline() }} placeholder={labels.filterPlaceholder} aria-label={labels.filterNotes} />
            </label>
            <div className="graph-filter-switches">
              <label className="graph-switch-row"><span>{labels.keywords}</span><input type="checkbox" checked={keywordOnly} onChange={(event) => setKeywordOnly(event.target.checked)} /></label>
              <label className="graph-switch-row"><span>{labels.attachments}</span><input type="checkbox" checked={attachmentOnly} onChange={(event) => setAttachmentOnly(event.target.checked)} /></label>
              <label className="graph-switch-row"><span>{labels.collaborators}</span><input type="checkbox" checked={showCollaborators} onChange={(event) => setShowCollaborators(event.target.checked)} /></label>
              <label className="graph-switch-row"><span>{labels.orphans}</span><input type="checkbox" checked={showOrphans} onChange={(event) => setShowOrphans(event.target.checked)} /></label>
            </div>
            <details className="graph-filter-section" open>
              <summary>{labels.groups}</summary>
              <button type="button" className="graph-new-group" onClick={addGroup}>{labels.newGroup}</button>
              {groups.map((group) => (
                <div className="graph-group-row" key={group.id}>
                  <input value={group.name} onChange={(event) => updateGroup(group.id, { name: event.target.value })} aria-label={labels.groupName} />
                  <input value={group.query} onChange={(event) => updateGroup(group.id, { query: event.target.value })} placeholder={labels.groupQuery} aria-label={labels.groupQuery} />
                  <input type="color" value={group.color} onChange={(event) => updateGroup(group.id, { color: event.target.value })} aria-label={labels.groupName} />
                  <button type="button" className="icon-button" title={`${labels.removeGroup}: ${group.name}`} aria-label={`${labels.removeGroup}: ${group.name}`} onClick={() => setGroups((current) => current.filter((item) => item.id !== group.id))}><X size={15} /></button>
                </div>
              ))}
            </details>
            <details className="graph-filter-section" open>
              <summary>{labels.display}</summary>
              <label className="graph-switch-row"><span>{labels.arrows}</span><input type="checkbox" checked={showArrows} onChange={(event) => setShowArrows(event.target.checked)} /></label>
              <label className="graph-range-row"><span>{labels.textFade}</span><div><output>{textFade.toFixed(2)}</output><input type="range" min="-1.1" max="3" step="0.01" value={textFade} onChange={(event) => setTextFade(Number(event.target.value))} /></div></label>
              <label className="graph-range-row"><span>{labels.nodeSize}</span><div><output>{nodeScale.toFixed(2)}</output><input type="range" min="0.5" max="2.5" step="0.01" value={nodeScale} onChange={(event) => setNodeScale(Number(event.target.value))} /></div></label>
              <label className="graph-range-row"><span>{labels.linkThickness}</span><div><output>{linkWidth.toFixed(2)}</output><input type="range" min="0.5" max="5" step="0.01" value={linkWidth} onChange={(event) => setLinkWidth(Number(event.target.value))} /></div></label>
            </details>
            <details className="graph-filter-section" open>
              <summary>{labels.forces}</summary>
              <label className="graph-range-row"><span>{labels.centralForce}</span><div><output>{forces.center.toFixed(2)}</output><input type="range" min="0" max="1.5" step="0.01" value={forces.center} onChange={(event) => updateForce('center', Number(event.target.value))} /></div></label>
              <label className="graph-range-row"><span>{labels.repulsionForce}</span><div><output>{forces.repulsion.toFixed(2)}</output><input type="range" min="0" max="20" step="0.01" value={forces.repulsion} onChange={(event) => updateForce('repulsion', Number(event.target.value))} /></div></label>
              <label className="graph-range-row"><span>{labels.linkForce}</span><div><output>{forces.link.toFixed(2)}</output><input type="range" min="0" max="1.5" step="0.01" value={forces.link} onChange={(event) => updateForce('link', Number(event.target.value))} /></div></label>
              <label className="graph-range-row"><span>{labels.linkDistance}</span><div><output>{forces.distance.toFixed(0)}</output><input type="range" min="10" max="100" step="1" value={forces.distance} onChange={(event) => updateForce('distance', Number(event.target.value))} /></div></label>
              <button type="button" className="graph-animate-button" onClick={animateGraph}>{labels.animateGraph}</button>
            </details>
          </aside>
        )}
        <div className={`graph-canvas ${fullscreen ? 'graph-canvas-fullscreen' : ''}`} ref={canvasRef}>
          <div className="graph-canvas-top">
            <button type="button" className="icon-button graph-filter-toggle" title={labels.filters} aria-label={labels.filters} onClick={() => setShowFilterPanel((open) => !open)}><SlidersHorizontal size={16} /></button>
            <span><span className="graph-live-dot" />{labels.workspace}</span>
            <span>{labels.graphHint}</span>
            <div className="graph-controls" aria-label={labels.resetGraph}>
              <button type="button" className="icon-button" title={playing ? labels.pauseTimeline : labels.playTimeline} aria-label={playing ? labels.pauseTimeline : labels.playTimeline} onClick={() => playing ? setPlaying(false) : startTimeline()}>{playing ? <Pause size={15} /> : <Play size={15} />}</button>
              <button
                type="button"
                className="icon-button"
                title={playing || timelineActive ? labels.resetTimeline : labels.refreshGraph}
                aria-label={playing || timelineActive ? labels.resetTimeline : labels.refreshGraph}
                onClick={playing || timelineActive ? resetTimeline : refreshGraph}
              ><RotateCcw size={15} /></button>
              <button type="button" className="icon-button" title={labels.zoomOut} aria-label={labels.zoomOut} onClick={() => zoomAt(0.82)}><ZoomOut size={15} /></button>
              <span className="zoom-level">{Math.round(zoom * 100)}%</span>
              <button type="button" className="icon-button" title={labels.zoomIn} aria-label={labels.zoomIn} onClick={() => zoomAt(1.22)}><ZoomIn size={15} /></button>
              <button type="button" className="icon-button" title={labels.resetGraph} aria-label={labels.resetGraph} onClick={resetView}><LocateFixed size={15} /></button>
              <button type="button" className="icon-button" title={fullscreen ? labels.exitFullscreen : labels.fullscreen} aria-label={fullscreen ? labels.exitFullscreen : labels.fullscreen} onClick={() => void toggleFullscreen()}>{fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
            </div>
          </div>
          {timelineActive && <input className="graph-timeline" type="range" min="0" max={filteredNodes.length} value={Math.min(timelineStep, filteredNodes.length)} aria-label={labels.playTimeline} onChange={(event) => { setPlaying(false); setTimelineStep(Number(event.target.value)) }} />}
          <svg
          ref={svgRef}
          className={`graph-svg ${dragging ? 'is-dragging' : ''}`}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={labels.graphDescription}
          onPointerDown={beginPan}
          onPointerMove={movePointer}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
        >
          <defs>
            <pattern id="graph-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="1" className="grid-dot" />
            </pattern>
            <marker id="graph-arrowhead" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" className="graph-arrowhead" />
            </marker>
            {edges.map((edge, index) => {
              const sourcePoint = positionOf(edge.source)
              const targetPoint = positionOf(edge.target)
              return (
                <linearGradient key={edge.id} id={`graph-link-${index}`} gradientUnits="userSpaceOnUse" x1={sourcePoint.x} y1={sourcePoint.y} x2={targetPoint.x} y2={targetPoint.y}>
                            <stop offset="0%" stopColor={edge.source.color} />
                            <stop offset="100%" stopColor={edge.target.color} />
                </linearGradient>
              )
            })}
          </defs>
          <rect width={width} height={height} fill="url(#graph-grid)" />
          <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
            {edges.map((edge, index) => {
              const source = positionOf(edge.source)
              const target = positionOf(edge.target)
              const distance = Math.hypot(target.x - source.x, target.y - source.y) || 1
              const targetNode = visibleNodes.find((node) => node.id === edge.target.id)
              const sourceNode = visibleNodes.find((node) => node.id === edge.source.id)
              const targetRadius = (targetNode === visibleNodes[0] ? 34 : 27) * nodeScale
              const sourceRadius = (sourceNode === visibleNodes[0] ? 34 : 27) * nodeScale
              const directionX = (target.x - source.x) / distance
              const directionY = (target.y - source.y) / distance
              const arrowTip = {
                x: target.x - directionX * Math.max(0, targetRadius - 1),
                y: target.y - directionY * Math.max(0, targetRadius - 1),
              }
              const lineStart = edge.bidirectional
                ? { x: source.x + directionX * Math.max(0, sourceRadius - 1), y: source.y + directionY * Math.max(0, sourceRadius - 1) }
                : source
              const path = `M ${source.x} ${source.y} L ${target.x} ${target.y}`
              return (
                <g key={edge.id} className="graph-link">
                  <line x1={lineStart.x} y1={lineStart.y} x2={arrowTip.x} y2={arrowTip.y} stroke={`url(#graph-link-${index})`} markerStart={showArrows && edge.bidirectional ? 'url(#graph-arrowhead)' : undefined} markerEnd={showArrows ? 'url(#graph-arrowhead)' : undefined} style={{ strokeWidth: linkWidth }} />
                  <circle className="graph-pulse" r="3.5" fill={edge.source.color}>
                    <animateMotion path={path} dur={`${2.5 + (index % 3) * 0.45}s`} begin={`${(index % 5) * 0.35}s`} repeatCount="indefinite" />
                  </circle>
                </g>
              )
            })}
            {visibleNodes.map((node, index) => {
              const point = positionOf(node)
              const color = groupColorFor(node) ?? node.color
              const haloRadius = (index === 0 ? 34 : 27) * nodeScale
              const coreRadius = (index === 0 ? 10 : 7) * nodeScale
              const labelOpacity = clamp(1 - Math.max(0, textFade - zoom * 2) * 0.3, 0.15, 1)
              return (
                <g
                  key={node.id}
                  className={`graph-node ${selectedNoteId === node.id ? 'graph-node-selected' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={node.title}
                  transform={`translate(${point.x} ${point.y})`}
                  onPointerDown={(event) => beginNodeDrag(event, node)}
                  onClick={(event) => {
                    if (Date.now() < suppressClickUntilRef.current) {
                      event.preventDefault()
                      event.stopPropagation()
                      return
                    }
                    if (node.kind === 'team' && node.projectId) onSelectTeamMember(node.projectId)
                    else onSelectNote(node.id)
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return
                    if (node.kind === 'team' && node.projectId) onSelectTeamMember(node.projectId)
                    else onSelectNote(node.id)
                  }}
                >
                  <circle className="graph-node-halo" cx="0" cy="0" r={haloRadius} style={{ fill: color, fillOpacity: 0.15, stroke: color }} />
                  <circle className="graph-node-core" cx="0" cy="0" r={coreRadius} style={{ fill: color }} />
                  <text className="graph-node-label" x="0" y={haloRadius + 14} style={{ opacity: labelOpacity, fontSize: `${12 * Math.sqrt(nodeScale)}px` }}>{node.title.length > 23 ? `${node.title.slice(0, 21)}…` : node.title}</text>
                  <text className="graph-node-folder" x="0" y={haloRadius + 31} style={{ opacity: labelOpacity }}>{node.folder}</text>
                </g>
              )
            })}
          </g>
          </svg>
          {visibleNodes.length === 0 && (
            <div className="graph-empty-state" role="status">
              <p>{labels.noGraphResults}</p>
              <button type="button" className="graph-animate-button" onClick={resetFilters}>{labels.showAllNotes}</button>
            </div>
          )}
          <div className="graph-legend">
            <span><i className="legend-current" />{labels.selectedPage}</span>
            <span><i className="legend-linked" />{labels.linkedPage}</span>
          </div>
        </div>
      </div>
    </section>
  )
}
