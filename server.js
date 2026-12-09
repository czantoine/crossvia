import { createServer } from 'node:http'
import { createHash, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { AsyncLocalStorage } from 'node:async_hooks'
import { request as httpsRequest } from 'node:https'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isNewerVersionTag, latestVersionTag, parseVersionTag } from './scripts/next-version-tag.js'
import { isValidIsoDate, validateCalendarEvents, validateProjects } from './server/validation.js'
import { readJsonBody, sendJson } from './server/http.js'

const root = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.resolve(process.env.CROSSVIA_DATA_DIR || path.join(root, 'data'))
const legacyNotesDir = path.join(dataDir, 'notes')
const legacyConfigFile = path.join(dataDir, 'workspace.json')
const spacesDir = path.join(dataDir, 'spaces')
const spacesFile = path.join(dataDir, 'spaces.json')
const distDir = path.join(root, 'dist')
const development = process.argv.includes('--dev')
const maxBodyBytes = 2 * 1024 * 1024
const maxBackupBytes = 100 * 1024 * 1024
const maxAttachmentBytes = 20 * 1024 * 1024
const inlineImageTypes = {
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
}
const updateCacheTtlMs = 24 * 60 * 60 * 1000
const workspaceStorage = new AsyncLocalStorage()
let updateCache = { expiresAt: 0, latestVersion: null }
let updateRequest
let vite

const starterConfig = {
  schemaVersion: 1,
  workspaceName: 'My workspace',
  settings: { locale: 'en', theme: 'light', currency: 'USD', openingBalance: 0, vatRate: 20 },
  folderColors: {},
  graphPositions: {},
  events: [],
  projects: [],
}

function readGitVersion() {
  try {
    return execFileSync('git', ['describe', '--tags', '--match', 'v[0-9]*', '--abbrev=0'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return 'dev'
  }
}

const currentVersion = process.env.CROSSVIA_VERSION?.trim() || readGitVersion()

function fetchLatestVersion() {
  return new Promise((resolve) => {
    let settled = false
    const finish = (version) => {
      if (settled) return
      settled = true
      resolve(version)
    }
    const outgoing = httpsRequest({
      hostname: 'api.github.com',
      path: '/repos/czantoine/crossvia/tags?per_page=100',
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Crossvia-update-check',
      },
    }, (response) => {
      if (response.statusCode !== 200) {
        response.resume()
        finish(null)
        return
      }

      const chunks = []
      let size = 0
      response.setEncoding('utf8')
      response.on('data', (chunk) => {
        size += Buffer.byteLength(chunk)
        if (size > 512 * 1024) {
          outgoing.destroy()
          finish(null)
          return
        }
        chunks.push(chunk)
      })
      response.on('end', () => {
        try {
          const tags = JSON.parse(chunks.join(''))
          finish(Array.isArray(tags)
            ? latestVersionTag(tags.map((tag) => tag?.name).filter((tag) => typeof tag === 'string'))
            : null)
        } catch {
          finish(null)
        }
      })
      response.on('aborted', () => finish(null))
    })

    outgoing.setTimeout(5000, () => outgoing.destroy())
    outgoing.on('error', () => finish(null))
    outgoing.end()
  })
}

async function getLatestVersion() {
  if (Date.now() < updateCache.expiresAt) return updateCache.latestVersion
  if (!updateRequest) {
    updateRequest = fetchLatestVersion()
      .then((latestVersion) => {
        updateCache = { expiresAt: Date.now() + updateCacheTtlMs, latestVersion }
        return latestVersion
      })
      .finally(() => { updateRequest = null })
  }
  return updateRequest
}

async function getUpdateStatus() {
  const enabled = !['false', '0'].includes((process.env.CROSSVIA_UPDATE_CHECK || '').toLowerCase())
  if (!enabled || !parseVersionTag(currentVersion)) {
    return { enabled, currentVersion, latestVersion: null, updateAvailable: false }
  }

  const latestVersion = await getLatestVersion()
  return {
    enabled,
    currentVersion,
    latestVersion,
    updateAvailable: Boolean(latestVersion && isNewerVersionTag(latestVersion, currentVersion)),
  }
}

function activePaths() {
  return workspaceStorage.getStore() ?? { notesDir: legacyNotesDir, configFile: legacyConfigFile, spaceId: 'camping' }
}

function slugify(value) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9 _-]/g, '').trim().replace(/[\s_]+/g, '-') || 'untitled'
}

function folderSegments(value = '') {
  if (!value || value === 'Unfiled' || value === 'Sans dossier') return []
  const segments = value.replace(/\\/g, '/').split('/')
  if (segments.some((segment) => !segment.trim() || segment.trim() === '.' || segment.trim() === '..')) {
    throw Object.assign(new Error('Invalid folder path.'), { status: 400 })
  }
  return segments.map((segment) => segment.normalize('NFC').replace(/[^\p{L}\p{N} _-]/gu, '').trim())
}

function safeFolderPath(folder = '') {
  const { notesDir } = activePaths()
  const target = path.resolve(notesDir, ...folderSegments(folder))
  if (target !== notesDir && !target.startsWith(`${notesDir}${path.sep}`)) {
    throw Object.assign(new Error('Folder path is outside the notes directory.'), { status: 400 })
  }
  return target
}

async function readConfig(filePath = activePaths().configFile) {
  try {
    const config = JSON.parse(await fs.readFile(filePath, 'utf8'))
    if (!Number.isInteger(config.revision) || config.revision < 0) config.revision = 0
    return config
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    const initial = { ...starterConfig, revision: 0 }
    const revision = await writeConfig(initial, filePath)
    return { ...initial, revision }
  }
}

async function writeConfig(config, filePath = activePaths().configFile) {
  const next = { ...config, revision: Number.isInteger(config.revision) ? config.revision + 1 : 1 }
  const temporary = `${filePath}.${randomUUID()}.tmp`
  await fs.writeFile(temporary, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  await fs.rename(temporary, filePath)
  return next.revision
}

async function pathExists(filePath) {
  try {
    await fs.lstat(filePath)
    return true
  } catch (error) {
    if (error.code === 'ENOENT') return false
    throw error
  }
}

async function readSpaceRegistry() {
  try {
    const registry = JSON.parse(await fs.readFile(spacesFile, 'utf8'))
    if (!Array.isArray(registry.spaces)
      || !registry.spaces.some((space) => space.id === 'camping')
      || registry.spaces.some((space) => !space || typeof space.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,80}$/.test(space.id))) {
      throw new Error('Invalid workspace registry.')
    }
    return registry
  } catch (error) {
    if (error.code === 'ENOENT') throw error
    throw Object.assign(new Error('Workspace registry is invalid.'), { status: 500 })
  }
}

async function writeSpaceRegistry(registry) {
  const temporary = `${spacesFile}.${randomUUID()}.tmp`
  await fs.writeFile(temporary, `${JSON.stringify(registry, null, 2)}\n`, 'utf8')
  await fs.rename(temporary, spacesFile)
}

function emptySpaceConfig(name, icon, settings = starterConfig.settings) {
  return {
    ...starterConfig,
    workspaceName: name,
    workspaceIcon: icon,
    settings: { ...settings },
    folderColors: {},
    graphPositions: {},
    projects: [],
  }
}

async function ensureSpaceDirectory(id, name, icon, settings) {
  const spaceRoot = path.join(spacesDir, id)
  await fs.mkdir(path.join(spaceRoot, 'notes'), { recursive: true })
  const configPath = id === 'camping' ? legacyConfigFile : path.join(spaceRoot, 'workspace.json')
  if (!await pathExists(configPath)) await writeConfig(emptySpaceConfig(name, icon, settings), configPath)
}

async function migrateLegacyWorkspace(current) {
  const tree = await listMarkdownFiles(path.join(spacesDir, 'camping', 'notes'))
  const atelierFolders = new Set(['Getting started', 'Operations', 'Studio', 'Projects'])
  const personnelFolders = new Set(['Personal'])
  const folderDestinations = [
    ...[...atelierFolders].map((folder) => ({ folder, spaceId: 'atelier' })),
    ...[...personnelFolders].map((folder) => ({ folder, spaceId: 'personnel' })),
  ]
  const hasProjectNotes = tree.notes.some((note) => note.folder === 'Projects' || note.folder.startsWith('Projects/'))
  const movedNoteIds = new Set(tree.notes
    .filter((note) => atelierFolders.has(note.folder.split('/')[0]) || personnelFolders.has(note.folder.split('/')[0]))
    .map((note) => note.id))

  for (const { folder, spaceId } of folderDestinations.filter(({ folder }) => folder !== 'Projects' || hasProjectNotes)) {
    const source = path.join(spacesDir, 'camping', 'notes', folder)
    if (!await pathExists(source)) continue
    const target = path.join(spacesDir, spaceId, 'notes', folder)
    if (await pathExists(target)) throw new Error(`Cannot migrate ${folder}: the destination already exists.`)
    await fs.rename(source, target)
  }

  const atelierConfigPath = path.join(spacesDir, 'atelier', 'workspace.json')
  const personnelConfigPath = path.join(spacesDir, 'personnel', 'workspace.json')
  const atelierConfig = await readConfig(atelierConfigPath)
  const personnelConfig = await readConfig(personnelConfigPath)
  const projects = Array.isArray(current.projects) ? current.projects : []
  const atelierProjects = projects.filter((project) => ['studio-launch', 'field-notes'].includes(project.id))
  const movedProjects = new Set(atelierProjects)
  const movedFolderRoots = new Set([...atelierFolders, ...personnelFolders])
  const colors = current.folderColors && typeof current.folderColors === 'object' ? current.folderColors : {}
  const graphPositions = current.graphPositions && typeof current.graphPositions === 'object' ? current.graphPositions : {}

  atelierConfig.projects = atelierProjects
  atelierConfig.folderColors = Object.fromEntries(Object.entries(colors).filter(([folder]) => atelierFolders.has(folder.split('/')[0])))
  atelierConfig.graphPositions = Object.fromEntries(Object.entries(graphPositions).filter(([id]) => movedNoteIds.has(id)))
  personnelConfig.folderColors = Object.fromEntries(Object.entries(colors).filter(([folder]) => personnelFolders.has(folder.split('/')[0])))
  personnelConfig.graphPositions = {}
  current.projects = projects.filter((project) => !movedProjects.has(project))
  current.folderColors = Object.fromEntries(Object.entries(colors).filter(([folder]) => !movedFolderRoots.has(folder.split('/')[0])))
  current.graphPositions = Object.fromEntries(Object.entries(graphPositions).filter(([id]) => !movedNoteIds.has(id)))

  await Promise.all([
    writeConfig(atelierConfig, atelierConfigPath),
    writeConfig(personnelConfig, personnelConfigPath),
    writeConfig(current, legacyConfigFile),
  ])
}

async function initializeSpaces() {
  await fs.mkdir(spacesDir, { recursive: true })
  const campingRoot = path.join(spacesDir, 'camping')
  const campingNotes = path.join(campingRoot, 'notes')
  await fs.mkdir(campingRoot, { recursive: true })

  if (!await pathExists(spacesFile)) {
    const legacyStats = await fs.lstat(legacyNotesDir).catch((error) => error.code === 'ENOENT' ? null : Promise.reject(error))
    if (legacyStats && !legacyStats.isSymbolicLink()) {
      if (await pathExists(campingNotes)) throw new Error('Cannot migrate notes: the Camping workspace already has a notes folder.')
      await fs.rename(legacyNotesDir, campingNotes)
    } else if (!await pathExists(campingNotes)) {
      await fs.mkdir(campingNotes, { recursive: true })
    }
    if (!await pathExists(legacyNotesDir)) {
      await fs.symlink(path.relative(dataDir, campingNotes), legacyNotesDir, 'dir')
    }

    const current = await readConfig(legacyConfigFile)
    await ensureSpaceDirectory('camping', current.workspaceName || 'Camping', current.workspaceIcon || '', current.settings)
    await ensureSpaceDirectory('atelier', 'Atelier', '🎨', current.settings)
    await ensureSpaceDirectory('personnel', 'Personnel', '🏡', current.settings)
    await migrateLegacyWorkspace(current)
    await writeSpaceRegistry({
      spaces: [
        { id: 'camping' },
        { id: 'atelier' },
        { id: 'personnel' },
      ],
    })
    return
  }

  const registry = await readSpaceRegistry()
  const current = await readConfig(legacyConfigFile)
  await ensureSpaceDirectory('camping', current.workspaceName || 'Camping', current.workspaceIcon || '', current.settings)
  for (const space of registry.spaces) {
    if (space.id === 'camping') continue
    const spaceRoot = path.join(spacesDir, space.id)
    const configPath = path.join(spaceRoot, 'workspace.json')
    await fs.mkdir(path.join(spaceRoot, 'notes'), { recursive: true })
    if (!await pathExists(configPath)) {
      await writeConfig(emptySpaceConfig(space.name || space.id, space.icon || '', current.settings), configPath)
    }
  }
  if (!await pathExists(legacyNotesDir)) {
    await fs.symlink(path.relative(dataDir, campingNotes), legacyNotesDir, 'dir')
  }
}

async function workspacePaths(spaceId) {
  const registry = await readSpaceRegistry()
  if (!registry.spaces.some((space) => space.id === spaceId)) {
    throw Object.assign(new Error('Workspace not found.'), { status: 404 })
  }
  if (spaceId === 'camping') return { notesDir: path.join(spacesDir, 'camping', 'notes'), configFile: legacyConfigFile, spaceId }
  const spaceRoot = path.join(spacesDir, spaceId)
  return { notesDir: path.join(spaceRoot, 'notes'), configFile: path.join(spaceRoot, 'workspace.json'), spaceId }
}

async function listWorkspaces() {
  const registry = await readSpaceRegistry()
  return Promise.all(registry.spaces.map(async (space) => {
    const paths = await workspacePaths(space.id)
    const config = await readConfig(paths.configFile)
    return {
      id: space.id,
      name: config.workspaceName || space.name || space.id,
      icon: config.workspaceIcon || '',
    }
  }))
}

async function writeMarkdownFile(filePath, content) {
  const temporary = `${filePath}.${randomUUID()}.tmp`
  await fs.writeFile(temporary, content, 'utf8')
  await fs.rename(temporary, filePath)
}

function parseMarkdownFile(source, relativePath, modifiedAt) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n){0,2}([\s\S]*)$/)
  const fields = {}
  if (match) {
    for (const line of match[1].split(/\r?\n/)) {
      const field = line.match(/^([a-zA-Z]+):\s*(.*)$/)
      if (!field) continue
      try {
        fields[field[1]] = field[2].startsWith('"') ? JSON.parse(field[2]) : field[2]
      } catch {
        fields[field[1]] = field[2]
      }
    }
  }
  const folder = path.dirname(relativePath) === '.' ? 'Unfiled' : path.dirname(relativePath).split(path.sep).join('/')
  const fileName = path.basename(relativePath)
  const fallbackId = createHash('sha1').update(relativePath).digest('hex')
  return {
    id: fields.id || fallbackId,
    title: fields.title || path.basename(fileName, '.md'),
    folder,
    filePath: relativePath.split(path.sep).join('/'),
    content: match ? match[2] : source,
    color: fields.color || 'mint',
    date: isValidIsoDate(fields.date) ? fields.date : undefined,
    updated: new Date(modifiedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  }
}

function serializeMarkdown(note) {
  const dateField = isValidIsoDate(note.date) ? `date: ${note.date}\n` : ''
  return `---\nid: ${note.id}\ntitle: ${JSON.stringify(note.title)}\ncolor: ${note.color || 'mint'}\n${dateField}---\n\n${note.content || ''}`
}

async function listMarkdownFiles(directory = activePaths().notesDir, relativeDirectory = '') {
  const items = await fs.readdir(directory, { withFileTypes: true })
  const notes = []
  const folders = new Set()
  for (const item of items) {
    if (item.name === '.attachments') continue
    const absolute = path.join(directory, item.name)
    const relative = path.join(relativeDirectory, item.name)
    if (item.isDirectory()) {
      if (item.name === '.history') continue
      const folderName = relative.split(path.sep).join('/')
      folders.add(folderName)
      const nested = await listMarkdownFiles(absolute, relative)
      nested.notes.forEach((note) => notes.push(note))
      nested.folders.forEach((folder) => folders.add(folder))
      continue
    }
    if (!item.isFile() || !item.name.toLowerCase().endsWith('.md')) continue
    const [source, stats] = await Promise.all([fs.readFile(absolute, 'utf8'), fs.stat(absolute)])
    notes.push(parseMarkdownFile(source, relative, stats.mtimeMs))
  }
  return { notes, folders: [...folders] }
}

async function getWorkspace() {
  const [config, tree] = await Promise.all([readConfig(), listMarkdownFiles()])
  return {
    revision: Number.isInteger(config.revision) ? config.revision : 0,
    workspaceName: config.workspaceName || starterConfig.workspaceName,
    workspaceIcon: typeof config.workspaceIcon === 'string' ? config.workspaceIcon : '',
    settings: { ...starterConfig.settings, ...(config.settings || {}) },
    folderColors: config.folderColors && typeof config.folderColors === 'object' ? config.folderColors : {},
    graphPositions: config.graphPositions && typeof config.graphPositions === 'object' ? config.graphPositions : {},
    events: validateCalendarEvents(Array.isArray(config.events) ? config.events : []),
    projects: Array.isArray(config.projects) ? config.projects : [],
    notes: tree.notes.sort((left, right) => left.folder.localeCompare(right.folder) || left.title.localeCompare(right.title)),
    folders: tree.folders.sort((left, right) => left.localeCompare(right)),
  }
}

async function findNoteById(id) {
  const workspace = await getWorkspace()
  return workspace.notes.find((note) => note.id === id)
}

async function exportBackup() {
  const workspace = await getWorkspace()
  const attachments = []
  const root = path.join(activePaths().notesDir, '.attachments')

  async function collect(directory) {
    let items
    try {
      items = await fs.readdir(directory, { withFileTypes: true })
    } catch (error) {
      if (error.code === 'ENOENT') return
      throw error
    }
    for (const item of items) {
      const absolute = path.join(directory, item.name)
      if (item.isDirectory()) {
        await collect(absolute)
      } else if (item.isFile()) {
        if (attachments.length >= 2000) throw Object.assign(new Error('Workspace has too many attachments.'), { status: 413 })
        const relative = path.relative(root, absolute).split(path.sep)
        if (relative.length !== 2) continue
        const [noteKey, name] = relative
        if (!/^[0-9a-f]{64}$/i.test(noteKey) || !/^[0-9a-f-]{36}(?:\.[a-z0-9]{1,16})?$/i.test(name)) continue
        const content = await fs.readFile(absolute)
        attachments.push({ noteKey, name, content: content.toString('base64') })
      }
    }
  }

  await collect(root)
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    workspace,
    attachments,
  }
}

async function restoreBackup(data) {
  if (!data || data.schemaVersion !== 1 || !data.workspace || !Array.isArray(data.workspace.notes) || !Array.isArray(data.attachments)) {
    throw Object.assign(new Error('Invalid Crossvia backup.'), { status: 400 })
  }

  const workspace = data.workspace
  const events = validateCalendarEvents(workspace.events ?? [])
  const notes = workspace.notes
  if (notes.length > 100000) throw Object.assign(new Error('Backup contains too many notes.'), { status: 413 })

  const seenIds = new Set()
  const seenPaths = new Set()
  for (const note of notes) {
    if (!note || typeof note.id !== 'string' || !/^[-a-zA-Z0-9]{1,128}$/.test(note.id)
      || typeof note.title !== 'string' || typeof note.content !== 'string'
      || typeof note.folder !== 'string' || typeof note.filePath !== 'string') {
      throw Object.assign(new Error('Backup contains an invalid note.'), { status: 400 })
    }
    if (note.title.length > 180 || note.content.length > maxBodyBytes || seenIds.has(note.id)) {
      throw Object.assign(new Error('Backup contains an invalid note.'), { status: 400 })
    }
    if (note.date !== undefined && note.date !== '' && !isValidIsoDate(note.date)) {
      throw Object.assign(new Error('Backup contains an invalid note date.'), { status: 400 })
    }
    if (note.filePath.includes('\\') || path.isAbsolute(note.filePath) || note.filePath.split('/').some((segment) => !segment || segment === '.' || segment === '..')) {
      throw Object.assign(new Error('Backup contains an unsafe note path.'), { status: 400 })
    }
    if (!note.filePath.toLowerCase().endsWith('.md') || seenPaths.has(note.filePath)) {
      throw Object.assign(new Error('Backup contains an invalid note path.'), { status: 400 })
    }
    folderSegments(note.folder)
    seenIds.add(note.id)
    seenPaths.add(note.filePath)
  }

  const { notesDir, configFile } = activePaths()
  await fs.rm(notesDir, { recursive: true, force: true })
  await fs.mkdir(notesDir, { recursive: true })

  const config = await readConfig(configFile)
  config.workspaceName = typeof workspace.workspaceName === 'string' ? workspace.workspaceName.trim().slice(0, 100) || starterConfig.workspaceName : starterConfig.workspaceName
  config.workspaceIcon = typeof workspace.workspaceIcon === 'string' ? workspace.workspaceIcon.slice(0, 16) : ''
  config.settings = { ...starterConfig.settings, ...(workspace.settings && typeof workspace.settings === 'object' ? workspace.settings : {}) }
  config.folderColors = workspace.folderColors && typeof workspace.folderColors === 'object' ? workspace.folderColors : {}
  config.graphPositions = workspace.graphPositions && typeof workspace.graphPositions === 'object' ? workspace.graphPositions : {}
  config.events = events
  config.projects = Array.isArray(workspace.projects) ? workspace.projects : []

  for (const note of notes) {
    const target = path.resolve(notesDir, ...note.filePath.split('/'))
    if (target !== notesDir && !target.startsWith(`${notesDir}${path.sep}`)) {
      throw Object.assign(new Error('Backup contains an unsafe note path.'), { status: 400 })
    }
    await fs.mkdir(path.dirname(target), { recursive: true })
    await writeMarkdownFile(target, serializeMarkdown({
      id: note.id,
      title: note.title,
      color: typeof note.color === 'string' ? note.color : 'mint',
      date: note.date,
      content: note.content,
    }))
  }

  for (const attachment of data.attachments) {
    if (!attachment || typeof attachment.noteKey !== 'string' || typeof attachment.name !== 'string' || typeof attachment.content !== 'string') {
      throw Object.assign(new Error('Backup contains an invalid attachment.'), { status: 400 })
    }
    if (!/^[-a-zA-Z0-9]{1,128}$/.test(attachment.noteKey) && !/^[-a-zA-Z0-9]{1,128}$/.test(attachment.noteKey)) {
      throw Object.assign(new Error('Backup contains an invalid attachment.'), { status: 400 })
    }
  }

  await writeConfig(config, configFile)
  for (const attachment of data.attachments) {
    const note = notes.find((item) => createHash('sha256').update(item.id).digest('hex') === attachment.noteKey)
    if (!note) continue
    if (!/^[0-9a-f-]{36}(?:\.[a-z0-9]{1,16})?$/i.test(attachment.name)) {
      throw Object.assign(new Error('Backup contains an invalid attachment name.'), { status: 400 })
    }
    let content
    try {
      content = Buffer.from(attachment.content, 'base64')
    } catch {
      throw Object.assign(new Error('Backup contains an invalid attachment.'), { status: 400 })
    }
    if (content.length > maxAttachmentBytes) throw Object.assign(new Error('Backup attachment is too large.'), { status: 413 })
    const directory = attachmentDirectory(note.id)
    await fs.mkdir(directory, { recursive: true })
    await fs.writeFile(path.join(directory, attachment.name), content, { flag: 'wx' })
  }

  return getWorkspace()
}

async function createNoteFile(data) {
  const { notesDir } = activePaths()
  const title = String(data.title || 'Untitled note').trim().slice(0, 180) || 'Untitled note'
  const folder = String(data.folder || 'Unfiled')
  const directory = safeFolderPath(folder)
  await fs.mkdir(directory, { recursive: true })
  const base = slugify(title)
  const id = randomUUID()
  let suffix = 1
  let filePath = path.join(directory, `${base}.md`)
  while (true) {
    try {
      await fs.access(filePath)
      suffix += 1
      filePath = path.join(directory, `${base}-${suffix}.md`)
    } catch {
      break
    }
  }
  const note = {
    id,
    title,
    folder,
    color: data.color || 'mint',
    date: data.date ? String(data.date) : undefined,
    content: String(data.content || ''),
  }
  if (note.date && !isValidIsoDate(note.date)) {
    throw Object.assign(new Error('Date must use the YYYY-MM-DD format.'), { status: 400 })
  }
  await writeMarkdownFile(filePath, serializeMarkdown(note))
  const relativePath = path.relative(notesDir, filePath)
  return parseMarkdownFile(serializeMarkdown(note), relativePath, Date.now())
}

async function noteHistoryDirectory(noteId) {
  const { notesDir } = activePaths()
  const safeId = createHash('sha256').update(noteId).digest('hex')
  return path.join(notesDir, '.history', safeId)
}

async function archiveNoteVersion(note) {
  const directory = await noteHistoryDirectory(note.id)
  await fs.mkdir(directory, { recursive: true })
  const absolute = path.resolve(activePaths().notesDir, note.filePath)
  const source = await fs.readFile(absolute, 'utf8')
  const version = `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID()}`
  await fs.writeFile(path.join(directory, `${version}.json`), JSON.stringify({
    id: version,
    createdAt: new Date().toISOString(),
    source,
  }), 'utf8')

  const items = (await fs.readdir(directory)).filter((name) => name.endsWith('.json')).sort()
  if (items.length > 30) {
    await Promise.all(items.slice(0, items.length - 30).map((name) => fs.unlink(path.join(directory, name))))
  }
  return version
}

async function listNoteHistory(noteId) {
  const note = await findNoteById(noteId)
  if (!note) throw Object.assign(new Error('Note not found.'), { status: 404 })
  const directory = await noteHistoryDirectory(noteId)
  let items = []
  try {
    items = await fs.readdir(directory)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  const versions = await Promise.all(items.filter((name) => name.endsWith('.json')).map(async (name) => {
    const snapshot = JSON.parse(await fs.readFile(path.join(directory, name), 'utf8'))
    const parsed = parseMarkdownFile(snapshot.source, note.filePath, Date.now())
    return { id: snapshot.id, createdAt: snapshot.createdAt, title: parsed.title, content: parsed.content }
  }))
  return versions.sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}

async function restoreNoteHistory(noteId, versionId) {
  const note = await findNoteById(noteId)
  if (!note) throw Object.assign(new Error('Note not found.'), { status: 404 })
  if (!/^[-0-9A-Za-z:.]{1,200}$/.test(versionId)) throw Object.assign(new Error('Invalid history version.'), { status: 400 })
  const directory = await noteHistoryDirectory(noteId)
  const file = path.join(directory, `${versionId}.json`)
  const snapshot = JSON.parse(await fs.readFile(file, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') throw Object.assign(new Error('History version not found.'), { status: 404 })
    throw error
  }))
  const parsed = parseMarkdownFile(snapshot.source, note.filePath, Date.now())
  return updateNoteFile(noteId, { title: parsed.title, folder: parsed.folder, content: parsed.content, color: parsed.color, date: parsed.date })
}

async function updateNoteFile(id, data) {
  const { notesDir } = activePaths()
  const existing = await findNoteById(id)
  if (!existing) throw Object.assign(new Error('Note not found.'), { status: 404 })
  const title = String(data.title ?? existing.title).trim().slice(0, 180) || 'Untitled note'
  const folder = String(data.folder ?? existing.folder)
  const directory = safeFolderPath(folder)
  await fs.mkdir(directory, { recursive: true })
  const currentPath = path.resolve(notesDir, existing.filePath)
  const targetPath = path.join(directory, `${slugify(title)}.md`)
  if (targetPath !== currentPath) {
    try {
      await fs.access(targetPath)
      throw Object.assign(new Error('A Markdown file with that name already exists in this folder.'), { status: 409 })
    } catch (error) {
      if (error.status) throw error
      if (error.code !== 'ENOENT') throw error
    }
  }
  const note = {
    id,
    title,
    color: data.color ?? existing.color,
    date: data.date === undefined ? existing.date : String(data.date),
    content: String(data.content ?? existing.content),
  }
  if (note.date && !isValidIsoDate(note.date)) {
    throw Object.assign(new Error('Date must use the YYYY-MM-DD format.'), { status: 400 })
  }
  await archiveNoteVersion(existing)
  await writeMarkdownFile(targetPath, serializeMarkdown(note))
  if (targetPath !== currentPath) await fs.unlink(currentPath)
  const relativePath = path.relative(notesDir, targetPath)
  return parseMarkdownFile(serializeMarkdown(note), relativePath, Date.now())
}

function attachmentDirectory(noteId) {
  const { notesDir } = activePaths()
  const safeId = createHash('sha256').update(noteId).digest('hex')
  return path.join(notesDir, '.attachments', safeId)
}

async function saveNoteAttachment(request, noteId, url) {
  if (!await findNoteById(noteId)) throw Object.assign(new Error('Note not found.'), { status: 404 })
  const suppliedName = url.searchParams.get('filename') || ''
  const baseName = path.basename(path.win32.basename(suppliedName)).normalize('NFC')
  const displayName = baseName.replace(/[^\p{L}\p{N}._ -]/gu, '_').trim()
  if (!displayName || displayName === '.' || displayName === '..' || baseName.length > 180) {
    throw Object.assign(new Error('Invalid attachment filename.'), { status: 400 })
  }
  const suppliedExtension = path.extname(displayName).toLowerCase()
  const extension = /^\.[a-z0-9]{1,16}$/.test(suppliedExtension) ? suppliedExtension : ''
  const contentType = inlineImageTypes[extension]
  const storedName = `${randomUUID()}${extension}`
  const directory = attachmentDirectory(noteId)
  await fs.mkdir(directory, { recursive: true })
  const target = path.join(directory, storedName)
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > maxAttachmentBytes) {
      await fs.rm(target, { force: true })
      throw Object.assign(new Error('Attachment exceeds the 20 MB limit.'), { status: 413 })
    }
    chunks.push(chunk)
  }
  if (size === 0) throw Object.assign(new Error('Attachment is empty.'), { status: 400 })
  await fs.writeFile(target, Buffer.concat(chunks), { flag: 'wx' })
  const { spaceId } = activePaths()
  const urlPath = `/api/attachments/${encodeURIComponent(noteId)}/${storedName}?space=${encodeURIComponent(spaceId)}`
  const markdownLabel = displayName.replace(/[\\[\]]/g, '\\$&')
  return {
    name: displayName,
    url: urlPath,
    image: Boolean(contentType),
    markdown: contentType ? `![${markdownLabel}](${urlPath})` : `[${markdownLabel}](${urlPath})`,
  }
}

async function serveNoteAttachment(response, noteId, storedName) {
  if (!await findNoteById(noteId)) throw Object.assign(new Error('Note not found.'), { status: 404 })
  if (!/^[0-9a-f-]{36}(?:\.[a-z0-9]{1,16})?$/i.test(storedName)) {
    throw Object.assign(new Error('Attachment not found.'), { status: 404 })
  }
  const extension = path.extname(storedName).toLowerCase()
  const contentType = inlineImageTypes[extension]
  const target = path.join(attachmentDirectory(noteId), storedName)
  const content = await fs.readFile(target).catch((error) => {
    if (error.code === 'ENOENT') throw Object.assign(new Error('Attachment not found.'), { status: 404 })
    throw error
  })
  response.writeHead(200, {
    'Content-Type': contentType || 'application/octet-stream',
    'Content-Disposition': contentType ? 'inline' : 'attachment',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': content.length,
  })
  response.end(content)
}

async function createWorkspaceSpace(data) {
  const name = String(data.name || '').trim().slice(0, 100)
  if (!name) throw Object.assign(new Error('Workspace name is required.'), { status: 400 })
  const registry = await readSpaceRegistry()
  const baseId = slugify(name).toLowerCase()
  let id = baseId
  let suffix = 1
  while (registry.spaces.some((space) => space.id === id)) id = `${baseId}-${suffix++}`
  const icon = typeof data.icon === 'string' && data.icon.length <= 16 ? data.icon : ''
  const currentConfig = await readConfig(activePaths().configFile)
  const paths = { notesDir: path.join(spacesDir, id, 'notes'), configFile: path.join(spacesDir, id, 'workspace.json') }
  await fs.mkdir(paths.notesDir, { recursive: true })
  await writeConfig(emptySpaceConfig(name, icon, { ...currentConfig.settings, openingBalance: 0 }), paths.configFile)
  registry.spaces.push({ id })
  await writeSpaceRegistry(registry)
  return { id, name, icon }
}

async function deleteWorkspaceSpace(id) {
  if (id === 'camping') throw Object.assign(new Error('The Camping workspace cannot be deleted.'), { status: 400 })
  const registry = await readSpaceRegistry()
  if (!registry.spaces.some((space) => space.id === id)) {
    throw Object.assign(new Error('Workspace not found.'), { status: 404 })
  }
  await fs.rm(path.join(spacesDir, id), { recursive: true, force: true })
  registry.spaces = registry.spaces.filter((space) => space.id !== id)
  await writeSpaceRegistry(registry)
  return listWorkspaces()
}

async function handleApi(request, response, url) {
  const { pathname } = url
  if (request.method === 'GET' && pathname === '/api/backup') {
    return response.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="crossvia-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    }).end(JSON.stringify(await exportBackup()))
  }
  if (request.method === 'POST' && pathname === '/api/backup') {
    return sendJson(response, 200, await restoreBackup(await readJsonBody(request, maxBackupBytes)))
  }
  if (request.method === 'GET' && pathname === '/api/workspaces') {
    return sendJson(response, 200, await listWorkspaces())
  }
  if (request.method === 'POST' && pathname === '/api/workspaces') {
    return sendJson(response, 201, await createWorkspaceSpace(await readJsonBody(request)))
  }
  const workspaceRoute = pathname.match(/^\/api\/workspaces\/([^/]+)$/)
  if (request.method === 'DELETE' && workspaceRoute) {
    return sendJson(response, 200, await deleteWorkspaceSpace(decodeURIComponent(workspaceRoute[1])))
  }
  const { notesDir } = activePaths()
  const attachmentRoute = pathname.match(/^\/api\/attachments\/([^/]+)\/([^/]+)$/)
  if (request.method === 'GET' && attachmentRoute) {
    return serveNoteAttachment(response, decodeURIComponent(attachmentRoute[1]), decodeURIComponent(attachmentRoute[2]))
  }
  const noteAttachmentRoute = pathname.match(/^\/api\/notes\/([^/]+)\/attachments$/)
  if (request.method === 'POST' && noteAttachmentRoute) {
    return sendJson(response, 201, await saveNoteAttachment(request, decodeURIComponent(noteAttachmentRoute[1]), url))
  }
  const noteHistoryRoute = pathname.match(/^\/api\/notes\/([^/]+)\/history(?:\/([^/]+))?$/)
  if (noteHistoryRoute) {
    const noteId = decodeURIComponent(noteHistoryRoute[1])
    const versionId = noteHistoryRoute[2] ? decodeURIComponent(noteHistoryRoute[2]) : undefined
    if (request.method === 'GET' && !versionId) {
      return sendJson(response, 200, await listNoteHistory(noteId))
    }
    if (request.method === 'POST' && versionId) {
      return sendJson(response, 200, await restoreNoteHistory(noteId, versionId))
    }
  }
  if (request.method === 'GET' && pathname === '/api/workspace') {
    return sendJson(response, 200, await getWorkspace())
  }
  if (request.method === 'PUT' && pathname === '/api/workspace') {
    const body = await readJsonBody(request)
    const config = await readConfig()
    const ifMatch = request.headers['if-match']
    const headerRevision = typeof ifMatch === 'string' ? Number(ifMatch.replace(/^W\/"|"$/g, '')) : undefined
    const requestedRevision = Number.isInteger(body.revision) ? body.revision : headerRevision
    if (requestedRevision !== undefined && requestedRevision !== config.revision) {
      throw Object.assign(new Error('Workspace changed in another tab. Reload the latest workspace and retry.'), { status: 409 })
    }
    if (body.events !== undefined) config.events = validateCalendarEvents(body.events)
    if (Array.isArray(body.projects)) config.projects = validateProjects(body.projects)
    if (body.folderColors && typeof body.folderColors === 'object') {
      const entries = Object.entries(body.folderColors)
      if (entries.length > 500 || entries.some(([folder, color]) => folder.length > 240 || typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color))) {
        throw Object.assign(new Error('Invalid folder color settings.'), { status: 400 })
      }
      config.folderColors = Object.fromEntries(entries)
    }
    if (body.graphPositions && typeof body.graphPositions === 'object') {
      const entries = Object.entries(body.graphPositions)
      if (entries.length > 2000 || entries.some(([, point]) => !point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || Math.abs(point.x) > 5000 || Math.abs(point.y) > 5000)) {
        throw Object.assign(new Error('Invalid graph positions.'), { status: 400 })
      }
      config.graphPositions = Object.fromEntries(entries)
    }
    if (body.settings && typeof body.settings === 'object') {
      const { locale, theme, currency, openingBalance, vatRate } = body.settings
      if (locale !== undefined && !['en', 'fr'].includes(locale)) throw Object.assign(new Error('Unsupported workspace language.'), { status: 400 })
      if (theme !== undefined && !['light', 'dark'].includes(theme)) throw Object.assign(new Error('Unsupported color theme.'), { status: 400 })
      if (currency !== undefined && !['USD', 'EUR', 'CAD', 'GBP'].includes(currency)) throw Object.assign(new Error('Unsupported currency.'), { status: 400 })
      if (openingBalance !== undefined && (typeof openingBalance !== 'number' || !Number.isFinite(openingBalance) || Math.abs(openingBalance) > 1e12)) {
        throw Object.assign(new Error('Invalid opening treasury balance.'), { status: 400 })
      }
      if (vatRate !== undefined && (typeof vatRate !== 'number' || !Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100)) {
        throw Object.assign(new Error('Invalid VAT rate.'), { status: 400 })
      }
      config.settings = {
        ...config.settings,
        ...(locale ? { locale } : {}),
        ...(theme ? { theme } : {}),
        ...(currency ? { currency } : {}),
        ...(openingBalance === undefined ? {} : { openingBalance }),
        ...(vatRate === undefined ? {} : { vatRate }),
      }
    }
    if (typeof body.workspaceName === 'string') config.workspaceName = body.workspaceName.trim().slice(0, 100) || starterConfig.workspaceName
    if (typeof body.workspaceIcon === 'string') {
      if (body.workspaceIcon.length > 16) throw Object.assign(new Error('Workspace icon is too long.'), { status: 400 })
      config.workspaceIcon = body.workspaceIcon
    }
    const revision = await writeConfig(config)
    return sendJson(response, 200, { ok: true, revision })
  }
  if (request.method === 'POST' && pathname === '/api/notes') {
    const note = await createNoteFile(await readJsonBody(request))
    return sendJson(response, 201, note)
  }
  const noteRoute = pathname.match(/^\/api\/notes\/([^/]+)(?:\/(export))?$/)
  if (noteRoute) {
    const id = decodeURIComponent(noteRoute[1])
    const exporting = Boolean(noteRoute[2])
    if (request.method === 'GET' && !exporting) {
      const note = await findNoteById(id)
      if (!note) throw Object.assign(new Error('Note not found.'), { status: 404 })
      return sendJson(response, 200, note)
    }
    if (request.method === 'GET' && exporting) {
      const note = await findNoteById(id)
      if (!note) throw Object.assign(new Error('Note not found.'), { status: 404 })
      const absolute = path.resolve(notesDir, note.filePath)
      response.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': `attachment; filename="${path.basename(note.filePath)}"` })
      return response.end(await fs.readFile(absolute))
    }
    if (request.method === 'PUT' && !exporting) return sendJson(response, 200, await updateNoteFile(id, await readJsonBody(request)))
    if (request.method === 'DELETE' && !exporting) {
      const note = await findNoteById(id)
      if (!note) throw Object.assign(new Error('Note not found.'), { status: 404 })
      await fs.unlink(path.resolve(notesDir, note.filePath))
      await fs.rm(attachmentDirectory(id), { recursive: true, force: true })
      return sendJson(response, 200, { ok: true })
    }
  }
  if (request.method === 'POST' && pathname === '/api/folders') {
    const body = await readJsonBody(request)
    const parent = String(body.parent || '')
    const name = String(body.name || '').trim()
    if (!name) throw Object.assign(new Error('Folder name is required.'), { status: 400 })
    const folder = [parent, name].filter(Boolean).join('/')
    const target = safeFolderPath(folder)
    try {
      await fs.access(target)
      throw Object.assign(new Error('That folder already exists.'), { status: 409 })
    } catch (error) {
      if (error.status) throw error
      if (error.code !== 'ENOENT') throw error
    }
    await fs.mkdir(target, { recursive: true })
    return sendJson(response, 201, await getWorkspace())
  }
  if (request.method === 'PUT' && pathname === '/api/folders') {
    const body = await readJsonBody(request)
    const fromFolder = String(body.from || '')
    const toFolder = String(body.to || '')
    const source = safeFolderPath(fromFolder)
    const target = safeFolderPath(toFolder)
    if (source === target) return sendJson(response, 200, await getWorkspace())
    if (source === notesDir || target === notesDir || target.startsWith(`${source}${path.sep}`)) {
      throw Object.assign(new Error('That folder move is not allowed.'), { status: 400 })
    }
    try {
      await fs.access(target)
      throw Object.assign(new Error('A folder with that name already exists.'), { status: 409 })
    } catch (error) {
      if (error.status) throw error
      if (error.code !== 'ENOENT') throw error
    }
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.rename(source, target)
    const config = await readConfig()
    const colors = config.folderColors && typeof config.folderColors === 'object' ? config.folderColors : {}
    const movedColors = Object.entries(colors)
      .filter(([folder]) => folder === fromFolder || folder.startsWith(`${fromFolder}/`))
      .map(([folder, color]) => [`${toFolder}${folder.slice(fromFolder.length)}`, color])
    config.folderColors = Object.fromEntries(Object.entries(colors)
      .filter(([folder]) => folder !== fromFolder && !folder.startsWith(`${fromFolder}/`)))
    movedColors.forEach(([folder, color]) => { config.folderColors[folder] = color })
    await writeConfig(config)
    return sendJson(response, 200, await getWorkspace())
  }
  if (request.method === 'DELETE' && pathname === '/api/folders') {
    const folder = url.searchParams.get('path') || ''
    const target = safeFolderPath(folder)
    if (target === notesDir) throw Object.assign(new Error('The notes root cannot be deleted.'), { status: 400 })
    try {
      await fs.rmdir(target)
    } catch (error) {
      if (error.code === 'ENOTEMPTY' || error.code === 'EEXIST') throw Object.assign(new Error('Only empty folders can be deleted.'), { status: 409 })
      throw error
    }
    const config = await readConfig()
    const colors = config.folderColors && typeof config.folderColors === 'object' ? config.folderColors : {}
    config.folderColors = Object.fromEntries(Object.entries(colors)
      .filter(([name]) => name !== folder && !name.startsWith(`${folder}/`)))
    await writeConfig(config)
    return sendJson(response, 200, await getWorkspace())
  }
  return sendJson(response, 404, { error: 'API route not found.' })
}

async function serveProductionFile(request, response, url) {
  const pathname = decodeURIComponent(url.pathname)
  let target = path.resolve(distDir, `.${pathname}`)
  if (target !== distDir && !target.startsWith(`${distDir}${path.sep}`)) {
    response.writeHead(400).end('Invalid path')
    return
  }
  try {
    const stats = await fs.stat(target)
    if (stats.isDirectory()) target = path.join(target, 'index.html')
  } catch {
    target = path.join(distDir, 'index.html')
  }
  const extension = path.extname(target)
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' }
  response.writeHead(200, { 'Content-Type': `${types[extension] || 'application/octet-stream'}; charset=utf-8` })
  response.end(await fs.readFile(target))
}

await initializeSpaces()
await readConfig(legacyConfigFile)

const httpServer = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost')
    if (url.pathname.startsWith('/api/')) {
      if (request.method === 'GET' && url.pathname === '/api/health') {
        return sendJson(response, 200, { status: 'ok', version: currentVersion })
      }
      if (request.method === 'GET' && url.pathname === '/api/version') {
        return sendJson(response, 200, { currentVersion })
      }
      if (request.method === 'GET' && url.pathname === '/api/update') {
        return sendJson(response, 200, await getUpdateStatus())
      }
      if (url.pathname === '/api/workspaces' || url.pathname.startsWith('/api/workspaces/')) {
        await handleApi(request, response, url)
        return
      }
      const spaceId = url.searchParams.get('space') || 'camping'
      const paths = await workspacePaths(spaceId)
      await workspaceStorage.run(paths, () => handleApi(request, response, url))
      return
    }
    if (vite) {
      vite.middlewares(request, response, () => response.writeHead(404).end('Not found'))
      return
    }
    await serveProductionFile(request, response, url)
  } catch (error) {
    if (!response.headersSent) sendJson(response, error.status || 500, { error: error.message || 'Internal server error.' })
    else response.end()
  }
})

if (development) {
  const { createServer: createViteServer } = await import('vite')
  vite = await createViteServer({
    appType: 'spa',
    server: { middlewareMode: true, hmr: { server: httpServer } },
  })
}

const port = Number(process.env.PORT || 5173)
const host = process.env.HOST || '127.0.0.1'
httpServer.listen(port, host, () => {
  const address = httpServer.address()
  const listeningPort = typeof address === 'object' && address ? address.port : port
  console.log(`Crossvia ${development ? 'development' : 'production'} server: http://${host}:${listeningPort}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await vite?.close()
    httpServer.close(() => process.exit(0))
  })
}
