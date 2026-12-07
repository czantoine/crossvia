import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { LocateFixed, Maximize2, Minimize2, Pause, Play, Plus, RotateCcw, Search, SlidersHorizontal, X, ZoomIn, ZoomOut } from 'lucide-react'

type Point = { x: number; y: number }
type GraphNode = Point & { id: string; title: string; folder: string; content: string; color: string; filePath?: string; kind?: 'note' | 'team' | 'folder'; folderPath?: string; projectId?: string; positionSaved?: boolean }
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
  folderHierarchy: string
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
  folderDirection: string
  towardRoot: string
  towardNotes: string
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
  filterGroup: string
  display: string
  arrows: string
  textFade: string
  nodeSize: string
  linkThickness: string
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
  compact?: boolean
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

function segmentsCross(firstStart: Point, firstEnd: Point, secondStart: Point, secondEnd: Point) {
  const orientation = (start: Point, end: Point, point: Point) =>
    (end.x - start.x) * (point.y - start.y) - (end.y - start.y) * (point.x - start.x)
  const firstSideStart = orientation(firstStart, firstEnd, secondStart)
  const firstSideEnd = orientation(firstStart, firstEnd, secondEnd)
  const secondSideStart = orientation(secondStart, secondEnd, firstStart)
  const secondSideEnd = orientation(secondStart, secondEnd, firstEnd)
  return firstSideStart * firstSideEnd < 0 && secondSideStart * secondSideEnd < 0
}

function resolveNodeReference(reference: string, nodes: GraphNode[]) {
  const linkableNodes = nodes.filter((node) => node.kind !== 'folder')
  const rawTarget = reference.split('|')[0].split('#')[0].trim().replace(/\\/g, '/')
  let target = rawTarget
  try {
    target = decodeURIComponent(rawTarget)
  } catch {
    target = rawTarget
  }
  const normalized = target.replace(/\.md$/i, '').toLocaleLowerCase()
  const basename = normalized.split('/').pop()?.replace(/[-_]+/g, ' ') ?? normalized
  return linkableNodes.find((node) => node.id === target)
    ?? linkableNodes.find((node) => node.filePath?.replace(/\\/g, '/').replace(/\.md$/i, '').toLocaleLowerCase() === normalized)
    ?? linkableNodes.find((node) => node.title.toLocaleLowerCase() === normalized)
    ?? linkableNodes.find((node) => node.title.toLocaleLowerCase() === basename)
}

function resolveFolderReference(reference: string, nodes: GraphNode[]) {
  const rawTarget = reference.split('|')[0].split('#')[0].trim().replace(/^folder:/i, '').replace(/\\/g, '/')
  let target = rawTarget
  try {
    target = decodeURIComponent(rawTarget)
  } catch {
    target = rawTarget
  }
  const normalized = target.replace(/\/+$/, '').toLocaleLowerCase()
  const basename = normalized.split('/').pop()?.replace(/[-_]+/g, ' ') ?? normalized
  const folders = nodes.filter((node) => node.kind === 'folder')
  return folders.find((node) => node.folderPath?.replace(/\\/g, '/').toLocaleLowerCase() === normalized)
    ?? folders.find((node) => node.title.toLocaleLowerCase() === normalized)
    ?? folders.find((node) => node.title.toLocaleLowerCase() === basename)
}

function isRootFolderPath(folder: string) {
  return !folder || folder.toLocaleLowerCase() === 'unfiled' || folder.toLocaleLowerCase() === 'sans dossier'
}

function nodeMatchesGroup(node: GraphNode, group: GraphGroup) {
  const query = group.query.trim().toLocaleLowerCase()
  return Boolean(query && `${node.title} ${node.folder} ${node.content}`.toLocaleLowerCase().includes(query))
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
  compact = false,
}: GraphCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const animationFrameRef = useRef<number | null>(null)
  const forceLayoutTimerRef = useRef<number | null>(null)
  const suppressClickUntilRef = useRef(0)
  const wheelHandlerRef = useRef<(event: globalThis.WheelEvent) => void>(() => undefined)
  const autoLayoutSignatureRef = useRef('')
  const autoLayoutCallbackRef = useRef<(onlyUnpositioned?: boolean, pinnedNode?: { id: string; point: Point }) => void>(() => undefined)
  const layoutCheckCallbackRef = useRef<() => boolean>(() => false)
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [horizontalScale, setHorizontalScale] = useState(1)
  const [dragging, setDragging] = useState(false)
  const [positionOverrides, setPositionOverrides] = useState<Record<string, Point>>({})
  const [filter, setFilter] = useState('')
  const [showFilterPanel, setShowFilterPanel] = useState(false)
  const [keywordOnly, setKeywordOnly] = useState(false)
  const [attachmentOnly, setAttachmentOnly] = useState(false)
  const [showCollaborators, setShowCollaborators] = useState(true)
  const [showOrphans, setShowOrphans] = useState(true)
  const [showArrows, setShowArrows] = useState(true)
  const [folderDirection, setFolderDirection] = useState<'root' | 'children'>('root')
  const [textFade, setTextFade] = useState(-1.1)
  const [nodeScale, setNodeScale] = useState(1)
  const [linkWidth, setLinkWidth] = useState(2.4)
  const [forces, setForces] = useState<ForceSettings>(defaultForces)
  const previousForcesRef = useRef(forces)
  const [groups, setGroups] = useState<GraphGroup[]>(() => readSavedGroups(spaceId))
  const [activeGroupIds, setActiveGroupIds] = useState<string[]>([])
  const [playing, setPlaying] = useState(false)
  const [timelineActive, setTimelineActive] = useState(false)
  const [timelineStep, setTimelineStep] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  const graphNodeSignature = nodes.map((node) => node.id).sort().join('|')
  const hasUnpositionedNodes = nodes.some((node) => !node.positionSaved)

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
    const updateScale = () => {
      const bounds = svg.getBoundingClientRect()
      if (!bounds.height) return
      const nextScale = clamp((bounds.width / bounds.height) / (width / height), 0.55, 3)
      setHorizontalScale((current) => Math.abs(current - nextScale) < 0.01 ? current : nextScale)
    }
    const observer = new ResizeObserver(updateScale)
    observer.observe(svg)
    updateScale()
    return () => observer.disconnect()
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
    if (forceLayoutTimerRef.current !== null) window.clearTimeout(forceLayoutTimerRef.current)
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
  const noteFolderRouteLinks = new Map<string, { source: GraphNode; target: GraphNode }>()
  const folderReferenceLinks = new Map<string, { source: GraphNode; target: GraphNode }>()
  nodes.filter((node) => node.kind !== 'folder' && node.kind !== 'team').forEach((source) => {
    const linkedTitles = Array.from(source.content.matchAll(/\[\[([^\]]+)\]\]/g), (match) => match[1])
    linkedTitles.forEach((title) => {
      const noteTarget = resolveNodeReference(title, nodes)
      if (noteTarget) {
        if (noteTarget.id !== source.id && noteTarget.kind !== 'team'
          && !isRootFolderPath(source.folder) && isRootFolderPath(noteTarget.folder)) {
          const routeId = [source.id, noteTarget.id].sort().join('::')
          noteFolderRouteLinks.set(routeId, { source, target: noteTarget })
        }
        return
      }
      const target = resolveFolderReference(title, nodes)
      if (!target?.folderPath
        || (!isRootFolderPath(source.folder)
          && source.folder !== target.folderPath
          && !source.folder.startsWith(`${target.folderPath}/`))) return
      folderReferenceLinks.set(`${source.id}->${target.id}`, { source, target })
    })
  })
  const connectedIds = new Set([
    ...allEdges
      .filter((edge) => showCollaborators || (edge.source.kind !== 'team' && edge.target.kind !== 'team'))
      .flatMap((edge) => [edge.source.id, edge.target.id]),
    ...Array.from(folderReferenceLinks.values()).flatMap(({ source, target }) => [source.id, target.id]),
  ])
  const normalizedFilter = filter.toLocaleLowerCase().trim()
  const activeGroups = groups.filter((group) => activeGroupIds.includes(group.id))
  const matchingNodes = nodes.filter((node) => {
    if (node.kind === 'folder') return false
    const searchable = `${node.title} ${node.folder} ${node.content}`.toLocaleLowerCase()
    const hasKeywords = /(^|\s)#[\p{L}\p{N}_-]+/u.test(node.content)
    const hasAttachments = /!\[\[[^\]]+\]\]|!\[[^\]]*\]\([^)]*\)|\[\[[^\]]+\.(?:png|jpe?g|gif|webp|svg|pdf|mp3|mp4)\]\]/i.test(node.content)
    return (!normalizedFilter || searchable.includes(normalizedFilter))
      && (!keywordOnly || hasKeywords)
      && (!attachmentOnly || hasAttachments)
      && (!activeGroups.length || activeGroups.some((group) => nodeMatchesGroup(node, group)))
      && (showCollaborators || node.kind !== 'team')
      && (showOrphans || connectedIds.has(node.id))
  })
  const relevantFolderPaths = new Set<string>()
  matchingNodes.filter((node) => node.kind !== 'team' && !isRootFolderPath(node.folder)).forEach((node) => {
    const segments = node.folder.split('/')
    segments.forEach((_segment, index) => relevantFolderPaths.add(segments.slice(0, index + 1).join('/')))
  })
  folderReferenceLinks.forEach(({ source, target }) => {
    if (!isRootFolderPath(source.folder) || !target.folderPath) return
    const segments = target.folderPath.split('/')
    segments.forEach((_segment, index) => relevantFolderPaths.add(segments.slice(0, index + 1).join('/')))
  })
  const matchingFolderNodes = nodes.filter((node) => node.kind === 'folder'
    && (relevantFolderPaths.has(node.folderPath ?? '')
      || Boolean(normalizedFilter && `${node.title} ${node.folderPath ?? ''}`.toLocaleLowerCase().includes(normalizedFilter))))
  const filteredNodes = [...matchingNodes, ...matchingFolderNodes]
  const timelineNodes = filteredNodes.filter((node) => node.kind !== 'folder')
  const visibleNodes = timelineActive
    ? [...filteredNodes.filter((node) => node.kind === 'folder'), ...timelineNodes.slice(0, timelineStep)]
    : filteredNodes

  const folderNodesByPath = new Map(nodes
    .filter((node) => node.kind === 'folder' && node.folderPath)
    .map((node) => [node.folderPath as string, node]))
  const notesByFolder = new Map<string, GraphNode[]>()
  nodes.filter((node) => node.kind !== 'folder' && node.kind !== 'team').forEach((note) => {
    const folderNotes = notesByFolder.get(note.folder) ?? []
    folderNotes.push(note)
    notesByFolder.set(note.folder, folderNotes)
  })
  const folderEdges: Array<{ id: string; source: GraphNode; target: GraphNode }> = []
  folderNodesByPath.forEach((folderNode, folderPath) => {
    const separator = folderPath.lastIndexOf('/')
    if (separator >= 0) {
      const parent = folderNodesByPath.get(folderPath.slice(0, separator))
      if (parent) folderEdges.push({ id: `${parent.id}->${folderNode.id}`, source: parent, target: folderNode })
    }
    notesByFolder.get(folderPath)?.forEach((note) => folderEdges.push({ id: `${folderNode.id}->${note.id}`, source: folderNode, target: note }))
  })
  const linkedFolderEdgeIds = new Set<string>()
  folderReferenceLinks.forEach(({ source, target }) => {
    if (isRootFolderPath(source.folder)) {
      const linkId = `reference:${source.id}->${target.id}`
      folderEdges.push({ id: linkId, source: target, target: source })
      linkedFolderEdgeIds.add(linkId)
      return
    }
    let currentPath = source.folder
    let childFolder = folderNodesByPath.get(currentPath)
    if (!childFolder) return
    linkedFolderEdgeIds.add(`${childFolder.id}->${source.id}`)
    while (currentPath !== target.folderPath) {
      const separator = currentPath.lastIndexOf('/')
      if (separator < 0) break
      const parentPath = currentPath.slice(0, separator)
      const parentFolder = folderNodesByPath.get(parentPath)
      if (!parentFolder) break
      linkedFolderEdgeIds.add(`${parentFolder.id}->${childFolder.id}`)
      currentPath = parentPath
      childFolder = parentFolder
    }
  })
  const folderRouteConnectors = new Set<string>()
  noteFolderRouteLinks.forEach(({ source, target }) => {
    let currentPath = source.folder
    let childFolder = folderNodesByPath.get(currentPath)
    if (!childFolder) return
    linkedFolderEdgeIds.add(`${childFolder.id}->${source.id}`)
    while (currentPath.includes('/')) {
      const separator = currentPath.lastIndexOf('/')
      const parentFolder = folderNodesByPath.get(currentPath.slice(0, separator))
      if (!parentFolder) break
      linkedFolderEdgeIds.add(`${parentFolder.id}->${childFolder.id}`)
      currentPath = currentPath.slice(0, separator)
      childFolder = parentFolder
    }
    const connectorId = `route:${childFolder.id}->${target.id}`
    if (!folderRouteConnectors.has(connectorId)) {
      folderEdges.push({ id: connectorId, source: target, target: childFolder })
      folderRouteConnectors.add(connectorId)
    }
    linkedFolderEdgeIds.add(connectorId)
  })

  const positionOf = (node: GraphNode) =>
    positionOverrides[node.id] ?? { x: node.x, y: node.y }
  const graphXBounds = nodes.reduce((bounds, node) => {
    const x = positionOf(node).x
    return { min: Math.min(bounds.min, x), max: Math.max(bounds.max, x) }
  }, { min: Number.POSITIVE_INFINITY, max: Number.NEGATIVE_INFINITY })
  const graphViewWidth = width * horizontalScale
  const graphScaleX = nodes.length > 1
    ? clamp((graphViewWidth - 140) / Math.max(1, graphXBounds.max - graphXBounds.min), 0.75, 2.5)
    : 1
  const graphOffsetX = nodes.length
    ? graphViewWidth / 2 - ((graphXBounds.min + graphXBounds.max) / 2) * graphScaleX
    : 0
  const displayPoint = (point: Point): Point => ({
    x: graphOffsetX + point.x * graphScaleX,
    y: point.y,
  })
  const visibleIds = new Set(visibleNodes.map((node) => node.id))
  const edges = allEdges.filter((edge) => !noteFolderRouteLinks.has(edge.id) && visibleIds.has(edge.source.id) && visibleIds.has(edge.target.id))
  const visibleFolderEdges = folderEdges.filter((edge) => visibleIds.has(edge.source.id) && visibleIds.has(edge.target.id))
  const animateLinkPulses = visibleNodes.length <= 160 && edges.length + visibleFolderEdges.length <= 240
  const visibleFolderReferenceLinks = Array.from(folderReferenceLinks.values())
    .filter(({ source, target }) => visibleIds.has(source.id) && visibleIds.has(target.id))
  const visibleNoteFolderRouteLinks = Array.from(noteFolderRouteLinks.values())
    .filter(({ source, target }) => visibleIds.has(source.id) && visibleIds.has(target.id))
  const connectionCounts = new Map(nodes.map((node) => [node.id, 0]))
  ;[
    ...allEdges.filter((edge) => !noteFolderRouteLinks.has(edge.id)),
    ...folderEdges,
  ].forEach((edge) => {
    connectionCounts.set(edge.source.id, (connectionCounts.get(edge.source.id) ?? 0) + 1)
    connectionCounts.set(edge.target.id, (connectionCounts.get(edge.target.id) ?? 0) + 1)
  })
  ;[
    ...folderReferenceLinks.values(),
    ...noteFolderRouteLinks.values(),
  ].forEach(({ source, target }) => {
    connectionCounts.set(source.id, (connectionCounts.get(source.id) ?? 0) + 1)
    connectionCounts.set(target.id, (connectionCounts.get(target.id) ?? 0) + 1)
  })
  const connectionScaleFor = (node: GraphNode) => 1 + Math.min(connectionCounts.get(node.id) ?? 0, 6) * 0.035
  const haloRadiusFor = (node: GraphNode) => (visibleNodes[0]?.id === node.id ? 34 : 27) * nodeScale * connectionScaleFor(node)
  const coreRadiusFor = (node: GraphNode) => (visibleNodes[0]?.id === node.id ? 10 : 7) * nodeScale * (1 + Math.min(connectionCounts.get(node.id) ?? 0, 6) * 0.02)
  const titleLabelWidthFor = (node: GraphNode) => {
    const title = node.title.length > 23 ? `${node.title.slice(0, 21)}…` : node.title
    return Math.max(14, title.length * 8 * Math.sqrt(nodeScale))
  }
  const minimumNodeDistanceFor = (first: GraphNode, second: GraphNode) => Math.max(
    haloRadiusFor(first) + haloRadiusFor(second) + 14,
    (titleLabelWidthFor(first) + titleLabelWidthFor(second)) / (2 * graphScaleX) + 36,
  )
  function findAvailablePoint(node: GraphNode, preferred: Point): Point | null {
    const isAvailable = (candidate: Point) => nodes.every((other) => {
      if (other.id === node.id) return true
      const otherPoint = positionOf(other)
      return Math.hypot(candidate.x - otherPoint.x, candidate.y - otherPoint.y)
        >= minimumNodeDistanceFor(node, other)
    })
    const bounded = {
      x: clamp(preferred.x, 35, width - 35),
      y: clamp(preferred.y, 35, height - 50),
    }
    if (isAvailable(bounded)) return bounded
    for (let radius = 12; radius <= 360; radius += 12) {
      for (let spoke = 0; spoke < 24; spoke += 1) {
        const angle = (spoke / 24) * Math.PI * 2
        const candidate = {
          x: clamp(bounded.x + Math.cos(angle) * radius, 35, width - 35),
          y: clamp(bounded.y + Math.sin(angle) * radius, 35, height - 50),
        }
        if (isAvailable(candidate)) return candidate
      }
    }
    return null
  }

  function resetPositions() {
    if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current)
    animationFrameRef.current = null
    setPositionOverrides({})
    autoLayoutSignatureRef.current = ''
    onResetPositions()
  }

  function resetFilters() {
    setFilter('')
    setKeywordOnly(false)
    setAttachmentOnly(false)
    setShowCollaborators(true)
    setShowOrphans(true)
    setShowArrows(true)
    setFolderDirection('root')
    setTextFade(-1.1)
    setNodeScale(1)
    setLinkWidth(2.4)
    setForces(defaultForces)
    setGroups([])
    setActiveGroupIds([])
    resetTimeline()
  }

  function addGroup() {
    setGroups((current) => [...current, {
      id: `group-${Date.now()}`,
      name: `${labels.newGroup} ${current.length + 1}`,
      query: filter.trim() || nodes.find((node) => node.id === selectedNoteId)?.title || nodes[0]?.title || '',
      color: ['#687587', '#b47765', '#9a855a', '#718997'][current.length % 4],
    }])
  }

  function updateGroup(groupId: string, patch: Partial<GraphGroup>) {
    setGroups((current) => current.map((group) => group.id === groupId ? { ...group, ...patch } : group))
  }

  function groupColorFor(node: GraphNode) {
    return groups.find((group) => (!activeGroups.length || activeGroupIds.includes(group.id)) && nodeMatchesGroup(node, group))?.color
  }

  function updateForce(key: keyof ForceSettings, value: number) {
    setForces((current) => ({ ...current, [key]: value }))
  }

  function activateNode(node: GraphNode) {
    if (node.kind === 'team' && node.projectId) {
      onSelectTeamMember(node.projectId)
      return
    }
    if (node.kind === 'folder' && node.folderPath) {
      const firstNote = nodes.find((candidate) => candidate.kind !== 'folder'
        && candidate.kind !== 'team'
        && (candidate.folder === node.folderPath || candidate.folder.startsWith(`${node.folderPath}/`)))
      if (firstNote) onSelectNote(firstNote.id)
      return
    }
    onSelectNote(node.id)
  }

  function animateGraph(onlyUnpositioned = false, pinnedNode?: { id: string; point: Point }) {
    const animatedNodes = filteredNodes.slice(0, 300)
    if (animatedNodes.length < 2) return
    const fixedNodeIds = new Set(onlyUnpositioned
      ? animatedNodes.filter((node) => node.positionSaved).map((node) => node.id)
      : [])
    if (pinnedNode) fixedNodeIds.add(pinnedNode.id)
    const moveableNodes = animatedNodes.filter((node) => !fixedNodeIds.has(node.id))
    if (moveableNodes.length === 0) return
    if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current)
    const points = new Map(animatedNodes.map((node) => [node.id, { ...positionOf(node) }]))
    if (pinnedNode && points.has(pinnedNode.id)) points.set(pinnedNode.id, pinnedNode.point)
    const velocities = new Map(animatedNodes.map((node) => [node.id, { x: 0, y: 0 }]))
    const forceEdges = [
      ...allEdges,
      ...folderEdges,
      ...Array.from(folderReferenceLinks.values(), ({ source, target }) => ({ id: `reference:${source.id}->${target.id}`, source, target })),
    ]
    const activeEdges = forceEdges.filter((edge) => points.has(edge.source.id) && points.has(edge.target.id))
    const crossingEdges = animatedNodes.length > 140
      ? []
      : activeEdges.length > 180
      ? activeEdges.filter((_edge, index) => index % Math.ceil(activeEdges.length / 180) === 0).slice(0, 180)
      : activeEdges
    const layoutIterations = animatedNodes.length > 200 ? 48 : animatedNodes.length > 100 ? 88 : 160
    const relaxationIterations = animatedNodes.length > 200 ? 6 : animatedNodes.length > 100 ? 14 : 24
    const animatedNodesById = new Map(animatedNodes.map((node) => [node.id, node]))
    const structuralEdgeIds = new Set(folderEdges.map((edge) => edge.id))
    for (let iteration = 0; iteration < layoutIterations; iteration += 1) {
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
          const minimumDistance = minimumNodeDistanceFor(first, second)
          const overlap = Math.max(0, minimumDistance - distance)
          const strength = forces.repulsion * 0.3 / distance + overlap * 0.035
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
        const sourceNode = animatedNodesById.get(edge.source.id) as GraphNode
        const targetNode = animatedNodesById.get(edge.target.id) as GraphNode
        const minimumDistance = haloRadiusFor(sourceNode) + haloRadiusFor(targetNode) + 16
        const targetDistance = Math.max(forces.distance * 4, minimumDistance)
        const structuralBoost = structuralEdgeIds.has(edge.id) ? 1.7 : 1
        const strength = (distance - targetDistance) * forces.link * 0.0018 * structuralBoost
        const sourceForce = forcesById.get(edge.source.id) as Point
        const targetForce = forcesById.get(edge.target.id) as Point
        sourceForce.x += (dx / distance) * strength
        sourceForce.y += (dy / distance) * strength
        targetForce.x -= (dx / distance) * strength
        targetForce.y -= (dy / distance) * strength
      }
      if (iteration % 4 === 0) {
        for (let left = 0; left < crossingEdges.length; left += 1) {
          for (let right = left + 1; right < crossingEdges.length; right += 1) {
            const first = crossingEdges[left]
            const second = crossingEdges[right]
            if ([first.source.id, first.target.id].some((id) => id === second.source.id || id === second.target.id)) continue
            const firstStart = points.get(first.source.id) as Point
            const firstEnd = points.get(first.target.id) as Point
            const secondStart = points.get(second.source.id) as Point
            const secondEnd = points.get(second.target.id) as Point
            if (!segmentsCross(firstStart, firstEnd, secondStart, secondEnd)) continue

            const signedDistance = (point: Point, lineStart: Point, lineEnd: Point) => {
              const dx = lineEnd.x - lineStart.x
              const dy = lineEnd.y - lineStart.y
              const length = Math.hypot(dx, dy) || 1
              return { value: (dx * (point.y - lineStart.y) - dy * (point.x - lineStart.x)) / length, normal: { x: -dy / length, y: dx / length } }
            }
            const firstStartSide = signedDistance(firstStart, secondStart, secondEnd)
            const firstEndSide = signedDistance(firstEnd, secondStart, secondEnd)
            const secondStartSide = signedDistance(secondStart, firstStart, firstEnd)
            const secondEndSide = signedDistance(secondEnd, firstStart, firstEnd)
            const candidates = [
              { id: first.source.id, distance: firstStartSide.value, side: Math.sign(firstEndSide.value), normal: firstStartSide.normal },
              { id: first.target.id, distance: firstEndSide.value, side: Math.sign(firstStartSide.value), normal: firstEndSide.normal },
              { id: second.source.id, distance: secondStartSide.value, side: Math.sign(secondEndSide.value), normal: secondStartSide.normal },
              { id: second.target.id, distance: secondEndSide.value, side: Math.sign(secondStartSide.value), normal: secondEndSide.normal },
            ].filter((candidate) => !fixedNodeIds.has(candidate.id) && candidate.side !== 0)
            const candidate = candidates.sort((a, b) => Math.abs(a.distance) - Math.abs(b.distance))[0]
            if (!candidate) continue
            const strength = Math.min(2.2, (Math.abs(candidate.distance) + 8) * 0.06)
            const force = forcesById.get(candidate.id) as Point
            force.x += candidate.normal.x * candidate.side * strength
            force.y += candidate.normal.y * candidate.side * strength
          }
        }
      }
      for (const node of animatedNodes) {
        if (fixedNodeIds.has(node.id)) {
          velocities.set(node.id, { x: 0, y: 0 })
          continue
        }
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
    for (let iteration = 0; iteration < relaxationIterations; iteration += 1) {
      for (let left = 0; left < animatedNodes.length; left += 1) {
        for (let right = left + 1; right < animatedNodes.length; right += 1) {
          const first = animatedNodes[left]
          const second = animatedNodes[right]
          const firstPoint = points.get(first.id) as Point
          const secondPoint = points.get(second.id) as Point
          const dx = firstPoint.x - secondPoint.x || 0.01
          const dy = firstPoint.y - secondPoint.y || 0.01
          const distance = Math.hypot(dx, dy) || 1
          const overlap = minimumNodeDistanceFor(first, second) - distance
          if (overlap <= 0) continue
          const firstIsFixed = fixedNodeIds.has(first.id)
          const secondIsFixed = fixedNodeIds.has(second.id)
          if (firstIsFixed && secondIsFixed) continue
          const correction = overlap * (firstIsFixed || secondIsFixed ? 0.9 : 0.45) / distance
          if (!firstIsFixed) {
            firstPoint.x = clamp(firstPoint.x + dx * correction, 35, width - 35)
            firstPoint.y = clamp(firstPoint.y + dy * correction, 35, height - 50)
          }
          if (!secondIsFixed) {
            secondPoint.x = clamp(secondPoint.x - dx * correction, 35, width - 35)
            secondPoint.y = clamp(secondPoint.y - dy * correction, 35, height - 50)
          }
        }
      }
    }
    const origins = new Map(moveableNodes.map((node) => [node.id, positionOf(node)]))
    const targets = new Map(moveableNodes.map((node) => [node.id, points.get(node.id) as Point]))
    const startTime = performance.now()
    const animateFrame = (time: number) => {
      const progress = clamp((time - startTime) / 850, 0, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = Object.fromEntries(moveableNodes.map((node) => {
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

  autoLayoutCallbackRef.current = animateGraph
  layoutCheckCallbackRef.current = () => {
    const hasTitleCollisions = nodes.some((first, index) => nodes.slice(index + 1).some((second) =>
      Math.hypot(positionOf(first).x - positionOf(second).x, positionOf(first).y - positionOf(second).y)
        < minimumNodeDistanceFor(first, second)))
    if (hasTitleCollisions) return true
    const layoutEdges = [...allEdges, ...folderEdges]
    const checkedEdges = layoutEdges.length > 180
      ? layoutEdges.filter((_edge, index) => index % Math.ceil(layoutEdges.length / 180) === 0).slice(0, 180)
      : layoutEdges
    return checkedEdges.some((first, index) => checkedEdges.slice(index + 1).some((second) => {
      if ([first.source.id, first.target.id].some((id) => id === second.source.id || id === second.target.id)) return false
      return segmentsCross(positionOf(first.source), positionOf(first.target), positionOf(second.source), positionOf(second.target))
    }))
  }

  useEffect(() => {
    if (!graphNodeSignature || graphNodeSignature === autoLayoutSignatureRef.current || nodes.length < 2) return
    const needsLayout = layoutCheckCallbackRef.current()
    autoLayoutSignatureRef.current = graphNodeSignature
    if (hasUnpositionedNodes || needsLayout) autoLayoutCallbackRef.current(hasUnpositionedNodes)
  }, [graphNodeSignature, hasUnpositionedNodes, nodes.length])

  useEffect(() => {
    if (previousForcesRef.current === forces) return
    previousForcesRef.current = forces
    if (forceLayoutTimerRef.current !== null) window.clearTimeout(forceLayoutTimerRef.current)
    forceLayoutTimerRef.current = window.setTimeout(() => {
      forceLayoutTimerRef.current = null
      autoLayoutCallbackRef.current()
    }, 180)
  }, [forces])

  useEffect(() => {
    if (!playing) return
    if (timelineStep >= timelineNodes.length) {
      setPlaying(false)
      setTimelineActive(false)
      return
    }
    const timer = window.setTimeout(() => setTimelineStep((step) => step + 1), 700)
    return () => window.clearTimeout(timer)
  }, [playing, timelineStep, timelineNodes.length])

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
      x: clamp(drag.origin.x + dx / (zoom * graphScaleX), 35, width - 35),
      y: clamp(drag.origin.y + dy / zoom, 35, height - 50),
    }
    const node = nodes.find((candidate) => candidate.id === drag.nodeId)
    const availablePoint = node ? findAvailablePoint(node, nextPoint) : nextPoint
    if (!availablePoint) return
    drag.lastPoint = availablePoint
    setPositionOverrides((current) => ({ ...current, [drag.nodeId as string]: availablePoint }))
  }

  function endPointer(event: PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current
    if (drag?.kind === 'node' && drag.moved && drag.nodeId && drag.lastPoint) {
      onMoveNode(drag.nodeId, drag.lastPoint)
      autoLayoutCallbackRef.current(false, { id: drag.nodeId, point: drag.lastPoint })
    }
    if (drag?.kind === 'node' && drag.moved) suppressClickUntilRef.current = Date.now() + 300
    dragRef.current = null
    setDragging(false)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  function zoomAt(factor: number, point: Point = { x: graphViewWidth / 2, y: height / 2 }) {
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
    if (timelineStep >= timelineNodes.length) setTimelineStep(0)
    setTimelineActive(true)
    setPlaying(true)
  }

  function resetTimeline() {
    setPlaying(false)
    setTimelineActive(false)
    setTimelineStep(0)
  }

  return (
    <section className={`graph-page${compact ? ' graph-page-compact' : ''} page-enter`}>
      {!compact && <div className="page-heading-row">
        <div>
          <p className="eyebrow">{labels.graphEyebrow}</p>
          <h1>{labels.graph}</h1>
          <p className="page-subtitle">
            {visibleNodes.filter((node) => node.kind !== 'team' && node.kind !== 'folder').length} {labels.notesCount} <span>·</span> {edges.length + visibleFolderReferenceLinks.length + visibleNoteFolderRouteLinks.length} {labels.linksCount}
          </p>
        </div>
        <button className="secondary-button" onClick={onCreateNote}>
          <Plus size={16} /> {labels.newNote}
        </button>
      </div>}
      <div className={`graph-workspace ${showFilterPanel ? '' : 'graph-workspace-wide'}`}>
        {showFilterPanel && (
          <aside className="graph-filter-panel">
            <div className="graph-filter-panel-header">
              <strong>{labels.filters}</strong>
              <span className="graph-match-count">{visibleNodes.filter((node) => node.kind !== 'team' && node.kind !== 'folder').length}/{nodes.filter((node) => node.kind !== 'team' && node.kind !== 'folder').length}</span>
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
                  <label className="graph-group-filter" title={`${labels.filterGroup}: ${group.name}`}>
                    <input type="checkbox" checked={activeGroupIds.includes(group.id)} aria-label={`${labels.filterGroup}: ${group.name}`} onChange={() => setActiveGroupIds((current) => current.includes(group.id) ? current.filter((id) => id !== group.id) : [...current, group.id])} />
                  </label>
                  <input type="color" value={group.color} onChange={(event) => updateGroup(group.id, { color: event.target.value })} aria-label={labels.groupName} />
                  <button type="button" className="icon-button" title={`${labels.removeGroup}: ${group.name}`} aria-label={`${labels.removeGroup}: ${group.name}`} onClick={() => { setGroups((current) => current.filter((item) => item.id !== group.id)); setActiveGroupIds((current) => current.filter((id) => id !== group.id)) }}><X size={15} /></button>
                </div>
              ))}
            </details>
            <details className="graph-filter-section" open>
              <summary>{labels.display}</summary>
              <label className="graph-switch-row"><span>{labels.arrows}</span><input type="checkbox" checked={showArrows} onChange={(event) => setShowArrows(event.target.checked)} /></label>
              <div className="graph-direction-row">
                <span>{labels.folderDirection}</span>
                <div className="graph-direction-control" role="group" aria-label={labels.folderDirection}>
                  <button type="button" aria-pressed={folderDirection === 'root'} onClick={() => setFolderDirection('root')}>{labels.towardRoot}</button>
                  <button type="button" aria-pressed={folderDirection === 'children'} onClick={() => setFolderDirection('children')}>{labels.towardNotes}</button>
                </div>
              </div>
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
          {timelineActive && <input className="graph-timeline" type="range" min="0" max={timelineNodes.length} value={Math.min(timelineStep, timelineNodes.length)} aria-label={labels.playTimeline} onChange={(event) => { setPlaying(false); setTimelineStep(Number(event.target.value)) }} />}
          <svg
          ref={svgRef}
          className={`graph-svg ${dragging ? 'is-dragging' : ''}`}
          viewBox={`0 0 ${width * horizontalScale} ${height}`}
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
              const sourcePoint = displayPoint(positionOf(edge.source))
              const targetPoint = displayPoint(positionOf(edge.target))
              return (
                <linearGradient key={edge.id} id={`graph-link-${index}`} gradientUnits="userSpaceOnUse" x1={sourcePoint.x} y1={sourcePoint.y} x2={targetPoint.x} y2={targetPoint.y}>
                            <stop offset="0%" stopColor={edge.source.color} />
                            <stop offset="100%" stopColor={edge.target.color} />
                </linearGradient>
              )
            })}
          </defs>
          <rect width={width * horizontalScale} height={height} fill="url(#graph-grid)" />
          <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
            {edges.map((edge, index) => {
              const source = displayPoint(positionOf(edge.source))
              const target = displayPoint(positionOf(edge.target))
              const distance = Math.hypot(target.x - source.x, target.y - source.y) || 1
              const targetRadius = haloRadiusFor(edge.target)
              const sourceRadius = haloRadiusFor(edge.source)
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
                  {animateLinkPulses && <circle className="graph-pulse" r="3.5" fill={edge.source.color}>
                    <animateMotion path={path} dur={`${2.5 + (index % 3) * 0.45}s`} begin={`${(index % 5) * 0.35}s`} repeatCount="indefinite" />
                  </circle>}
                </g>
              )
            })}
            {visibleFolderEdges.map((edge, index) => {
              const edgeStart = folderDirection === 'root' ? edge.target : edge.source
              const edgeEnd = folderDirection === 'root' ? edge.source : edge.target
              const source = displayPoint(positionOf(edgeStart))
              const target = displayPoint(positionOf(edgeEnd))
              const distance = Math.hypot(target.x - source.x, target.y - source.y) || 1
              const directionX = (target.x - source.x) / distance
              const directionY = (target.y - source.y) / distance
              const sourceNode = edgeStart
              const targetNode = edgeEnd
              const sourceRadius = haloRadiusFor(sourceNode)
              const targetRadius = haloRadiusFor(targetNode)
              const sourceOffset = Math.min(sourceRadius - 1, distance * 0.45)
              const targetOffset = Math.min(targetRadius - 1, distance * 0.45)
              const lineStart = {
                x: source.x + directionX * sourceOffset,
                y: source.y + directionY * sourceOffset,
              }
              const arrowTip = {
                x: target.x - directionX * targetOffset,
                y: target.y - directionY * targetOffset,
              }
              const path = `M ${lineStart.x} ${lineStart.y} L ${arrowTip.x} ${arrowTip.y}`
              return (
                <g key={edge.id}>
                  <line className={`graph-folder-link ${linkedFolderEdgeIds.has(edge.id) ? 'graph-folder-link-active' : ''}`} x1={lineStart.x} y1={lineStart.y} x2={arrowTip.x} y2={arrowTip.y} markerEnd={showArrows ? 'url(#graph-arrowhead)' : undefined} />
                  {animateLinkPulses && <circle className="graph-pulse graph-folder-pulse" r="3" fill={edgeStart.color}>
                    <animateMotion path={path} dur={`${2.5 + (index % 3) * 0.45}s`} begin={`${(index % 5) * 0.35}s`} repeatCount="indefinite" />
                  </circle>}
                </g>
              )
            })}
            {visibleNodes.map((node) => {
              const point = displayPoint(positionOf(node))
              const color = groupColorFor(node) ?? node.color
              const haloRadius = haloRadiusFor(node)
              const coreRadius = coreRadiusFor(node)
              const crowdingFade = Math.max(0, (visibleNodes.length - 50) / (180 * zoom))
              const labelOpacity = clamp(1 - Math.max(0, textFade - zoom * 2) * 0.3 - crowdingFade, 0.12, 1)
              return (
                <g
                  key={node.id}
                  className={`graph-node ${node.kind === 'folder' ? 'graph-folder-node' : ''} ${selectedNoteId === node.id ? 'graph-node-selected' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={node.folderPath ?? node.title}
                  transform={`translate(${point.x} ${point.y})`}
                  onPointerDown={(event) => beginNodeDrag(event, node)}
                  onClick={(event) => {
                    if (Date.now() < suppressClickUntilRef.current) {
                      event.preventDefault()
                      event.stopPropagation()
                      return
                    }
                    activateNode(node)
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return
                    activateNode(node)
                  }}
                >
                  <circle className="graph-node-halo" cx="0" cy="0" r={haloRadius} style={{ fill: color, fillOpacity: 0.15, stroke: color }} />
                  {node.kind === 'folder'
                    ? <rect className="graph-node-core" x={-coreRadius} y={-coreRadius} width={coreRadius * 2} height={coreRadius * 2} rx="3" style={{ fill: color }} />
                    : <circle className="graph-node-core" cx="0" cy="0" r={coreRadius} style={{ fill: color }} />}
                  <text className="graph-node-label" x="0" y={haloRadius + 14} style={{ opacity: labelOpacity, fontSize: `${12 * Math.sqrt(nodeScale)}px` }}>{node.title.length > 23 ? `${node.title.slice(0, 21)}…` : node.title}</text>
                    {(node.kind === 'team' || node.kind === 'folder' || isRootFolderPath(node.folder)) && (
                      <text className="graph-node-folder" x="0" y={haloRadius + 31} style={{ opacity: labelOpacity }}>{node.folder}</text>
                    )}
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
            <span><i className="legend-folder" />{labels.folderHierarchy}</span>
          </div>
        </div>
      </div>
    </section>
  )
}
