import assert from 'node:assert/strict'
import { request as httpRequest } from 'node:http'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
let server
let dataDirectory
let baseUrl

function request(pathname, { method = 'GET', body } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(pathname, baseUrl)
    const outgoing = httpRequest(url, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    }, (response) => {
      const chunks = []
      response.on('data', (chunk) => chunks.push(chunk))
      response.on('end', () => {
        const content = Buffer.concat(chunks).toString('utf8')
        resolve({ status: response.statusCode, body: content ? JSON.parse(content) : null })
      })
    })
    outgoing.on('error', reject)
    if (body !== undefined) outgoing.write(JSON.stringify(body))
    outgoing.end()
  })
}

function requestRaw(pathname, { method = 'GET', body, contentType = 'application/octet-stream' } = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(pathname, baseUrl)
    const outgoing = httpRequest(url, { method, headers: { 'Content-Type': contentType } }, (response) => {
      const chunks = []
      response.on('data', (chunk) => chunks.push(chunk))
      response.on('end', () => resolve({
        status: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks),
      }))
    })
    outgoing.on('error', reject)
    if (body !== undefined) outgoing.write(body)
    outgoing.end()
  })
}

async function startServer() {
  dataDirectory = await mkdtemp(path.join(os.tmpdir(), 'crossvia-tests-'))
  server = spawn(process.execPath, ['server.js'], {
    cwd: projectRoot,
    env: {
      ...process.env,
      PORT: '0',
      HOST: '127.0.0.1',
      CROSSVIA_DATA_DIR: dataDirectory,
      CROSSVIA_VERSION: 'dev',
      CROSSVIA_UPDATE_CHECK: 'false',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let output = ''
  let errors = ''
  server.stdout.setEncoding('utf8')
  server.stderr.setEncoding('utf8')
  server.stderr.on('data', (chunk) => { errors += chunk })
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Server did not start. ${output} ${errors}`)), 10_000)
    server.stdout.on('data', (chunk) => {
      output += chunk
      const match = output.match(/http:\/\/127\.0\.0\.1:(\d+)/)
      if (!match) return
      clearTimeout(timeout)
      baseUrl = match[0]
      resolve()
    })
    server.once('error', reject)
    server.once('exit', (code) => reject(new Error(`Server exited during startup with code ${code}. ${output}`)))
  })
}

async function stopServer() {
  if (server && server.exitCode === null) {
    server.kill('SIGTERM')
    await new Promise((resolve) => server.once('exit', resolve))
  }
  if (dataDirectory) await rm(dataDirectory, { recursive: true, force: true })
}


async function runTest(name, callback) {
  await callback()
  console.log(`PASS ${name}`)
}

async function main() {
  await startServer()
  await runTest('exports and restores a complete workspace backup', async () => {
    await request('/api/notes', {
      method: 'POST',
      body: { title: 'Backup note', folder: 'Projects', content: 'Keep this content', color: 'blue', date: '2026-12-10' },
    })
    await request('/api/workspace', {
      method: 'PUT',
      body: {
        workspaceName: 'Backed up workspace',
        folderColors: { Projects: '#123456' },
        events: [{ id: 'event-1', title: 'Planning', date: '2026-12-10', startTime: '09:00', endTime: '10:00', timeZone: 'Europe/Paris', recurrence: 'weekly', recurrenceUntil: '2026-12-31' }],
        projects: [{ id: 'project-1', name: 'Project', description: '', status: 'planning', members: [], entries: [], tasks: [] }],
      },
    })

    const exported = await request('/api/backup')
    assert.equal(exported.status, 200)
    assert.equal(exported.body.schemaVersion, 1)
    assert.equal(exported.body.workspace.workspaceName, 'Backed up workspace')
    assert.equal(exported.body.workspace.notes[0].content, 'Keep this content')
    assert.equal(exported.body.workspace.notes[0].date, '2026-12-10')
    assert.equal(exported.body.workspace.events[0].timeZone, 'Europe/Paris')
    assert.equal(exported.body.workspace.events[0].recurrence, 'weekly')

    await request('/api/workspace', {
      method: 'PUT',
      body: { workspaceName: 'Changed workspace', folderColors: {}, projects: [] },
    })
    await request('/api/notes', { method: 'DELETE' }).catch(() => {})

    const restored = await request('/api/backup', { method: 'POST', body: exported.body })
    assert.equal(restored.status, 200)
    assert.equal(restored.body.workspaceName, 'Backed up workspace')
    assert.equal(restored.body.notes[0].content, 'Keep this content')
    assert.equal(restored.body.notes[0].date, '2026-12-10')
    assert.equal(restored.body.events[0].recurrenceUntil, '2026-12-31')
    assert.equal(restored.body.folderColors.Projects, '#123456')

    await request(`/api/notes/${exported.body.workspace.notes[0].id}`, { method: 'DELETE' })
    await request('/api/folders?path=Projects', { method: 'DELETE' })
    await request('/api/workspace', {
      method: 'PUT',
      body: { workspaceName: 'My workspace', folderColors: {}, events: [], projects: [], settings: { locale: 'en', theme: 'light', currency: 'USD', openingBalance: 0, vatRate: 20 } },
    })
  })

  await runTest('starts with an isolated workspace registry and default settings', async () => {
    const spacesResponse = await request('/api/workspaces')
    assert.equal(spacesResponse.status, 200)
    assert.deepEqual(spacesResponse.body.map(({ id }) => id), ['camping', 'atelier', 'personnel'])

    const workspaceResponse = await request('/api/workspace')
    assert.equal(workspaceResponse.status, 200)
    assert.equal(workspaceResponse.body.settings.locale, 'en')
    assert.deepEqual(workspaceResponse.body.notes, [])
    assert.deepEqual(workspaceResponse.body.events, [])

    const atelierResponse = await request('/api/workspace?space=atelier')
    assert.equal(atelierResponse.status, 200)
    assert.deepEqual(atelierResponse.body.notes, [])
    assert.deepEqual(atelierResponse.body.projects, [])
  })

  await runTest('persists and validates calendar events', async () => {
    const event = {
      id: 'event-2',
      title: 'Team check-in',
      date: '2026-12-11',
      startTime: '09:30',
      endTime: '10:00',
      timeZone: 'America/Toronto',
      recurrence: 'monthly',
      recurrenceUntil: '2027-12-11',
    }
    const save = await request('/api/workspace', { method: 'PUT', body: { events: [event] } })
    assert.equal(save.status, 200)
    assert.deepEqual((await request('/api/workspace')).body.events, [event])

    const invalidTime = await request('/api/workspace', {
      method: 'PUT',
      body: { events: [{ ...event, endTime: '09:00' }] },
    })
    assert.equal(invalidTime.status, 400)

    const invalidZone = await request('/api/workspace', {
      method: 'PUT',
      body: { events: [{ ...event, timeZone: 'Mars/Olympus' }] },
    })
    assert.equal(invalidZone.status, 400)

    const invalidEnd = await request('/api/workspace', {
      method: 'PUT',
      body: { events: [{ ...event, recurrenceUntil: '2026-12-10' }] },
    })
    assert.equal(invalidEnd.status, 400)

    const rangeEvent = { ...event, recurrence: 'none', endDate: '2026-12-13', recurrenceUntil: undefined }
    const rangeSave = await request('/api/workspace', { method: 'PUT', body: { events: [rangeEvent] } })
    assert.equal(rangeSave.status, 200)

    const invalidRange = await request('/api/workspace', {
      method: 'PUT',
      body: { events: [{ ...rangeEvent, endDate: '2026-12-10' }] },
    })
    assert.equal(invalidRange.status, 400)
  })

  await runTest('persists and validates opening treasury and VAT rate', async () => {
    const defaultWorkspace = await request('/api/workspace')
    assert.equal(defaultWorkspace.body.settings.openingBalance, 0)
    assert.equal(defaultWorkspace.body.settings.vatRate, 20)

    const updateResponse = await request('/api/workspace', {
      method: 'PUT',
      body: { settings: { openingBalance: 12500.75, vatRate: 5.5 } },
    })
    assert.equal(updateResponse.status, 200)
    const updatedWorkspace = await request('/api/workspace')
    assert.equal(updatedWorkspace.body.settings.openingBalance, 12500.75)
    assert.equal(updatedWorkspace.body.settings.vatRate, 5.5)

    const invalidResponse = await request('/api/workspace', {
      method: 'PUT',
      body: { settings: { openingBalance: 'invalid' } },
    })
    assert.equal(invalidResponse.status, 400)

    const invalidVatResponse = await request('/api/workspace', {
      method: 'PUT',
      body: { settings: { vatRate: 101 } },
    })
    assert.equal(invalidVatResponse.status, 400)

    const createSpaceResponse = await request('/api/workspaces', {
      method: 'POST',
      body: { name: 'Fresh treasury space' },
    })
    assert.equal(createSpaceResponse.status, 201)
    const newWorkspace = await request(`/api/workspace?space=${createSpaceResponse.body.id}`)
    assert.equal(newWorkspace.body.settings.openingBalance, 0)
    assert.equal(newWorkspace.body.settings.vatRate, 5.5)
    await request(`/api/workspaces/${createSpaceResponse.body.id}`, { method: 'DELETE' })
  })

  await runTest('rejects stale workspace revisions', async () => {
    const initial = await request('/api/workspace')
    const firstUpdate = await request('/api/workspace', {
      method: 'PUT',
      body: { revision: initial.body.revision, workspaceName: 'Revision one' },
    })
    assert.equal(firstUpdate.status, 200)

    const staleUpdate = await request('/api/workspace', {
      method: 'PUT',
      body: { revision: initial.body.revision, workspaceName: 'Stale revision' },
    })
    assert.equal(staleUpdate.status, 409)
    assert.match(staleUpdate.body.error, /another tab/)
  })

  await runTest('can disable update checks without contacting GitHub', async () => {
    const versionResponse = await request('/api/version')
    assert.equal(versionResponse.status, 200)
    assert.deepEqual(versionResponse.body, { currentVersion: 'dev' })

    const response = await request('/api/update')
    assert.equal(response.status, 200)
    assert.deepEqual(response.body, {
      enabled: false,
      currentVersion: 'dev',
      latestVersion: null,
      updateAvailable: false,
    })
  })

  await runTest('persists folder colors for an empty workspace', async () => {
    const updateResponse = await request('/api/workspace?space=camping', {
      method: 'PUT',
      body: { folderColors: { Unfiled: '#ff00ff' } },
    })
    assert.equal(updateResponse.status, 200)
    const workspace = await request('/api/workspace?space=camping')
    assert.equal(workspace.body.folderColors.Unfiled, '#ff00ff')
    assert.deepEqual(workspace.body.notes, [])
  })

  await runTest('renames folders and preserves nested notes and colors', async () => {
    const createResponse = await request('/api/notes', {
      method: 'POST',
      body: { title: 'Folder note', folder: 'Drafts/Child', content: 'Keep this note' },
    })
    assert.equal(createResponse.status, 201)

    const colorResponse = await request('/api/workspace', {
      method: 'PUT',
      body: { folderColors: { Drafts: '#ff00ff', 'Drafts/Child': '#00aacc' } },
    })
    assert.equal(colorResponse.status, 200)

    const renameResponse = await request('/api/folders', {
      method: 'PUT',
      body: { from: 'Drafts', to: 'Archive' },
    })
    assert.equal(renameResponse.status, 200)
    assert.deepEqual(renameResponse.body.folders, ['Archive', 'Archive/Child'])
    assert.equal(renameResponse.body.notes[0].folder, 'Archive/Child')
    assert.equal(renameResponse.body.notes[0].content, 'Keep this note')
    assert.equal(renameResponse.body.folderColors.Archive, '#ff00ff')
    assert.equal(renameResponse.body.folderColors['Archive/Child'], '#00aacc')

    const persistedWorkspace = await request('/api/workspace')
    assert.equal(persistedWorkspace.body.notes[0].folder, 'Archive/Child')
    assert.equal(persistedWorkspace.body.folderColors.Archive, '#ff00ff')

    const deleteResponse = await request(`/api/notes/${createResponse.body.id}`, { method: 'DELETE' })
    assert.equal(deleteResponse.status, 200)
  })

  await runTest('rejects attempts to rename the virtual Unfiled root', async () => {
    const response = await request('/api/folders', {
      method: 'PUT',
      body: { from: 'Unfiled', to: 'Renamed' },
    })
    assert.equal(response.status, 400)
    assert.match(response.body.error, /not allowed/)
  })

  await runTest('deletes created workspaces but protects the legacy workspace', async () => {
    const createResponse = await request('/api/workspaces', {
      method: 'POST',
      body: { name: 'Temporary space' },
    })
    assert.equal(createResponse.status, 201)
    const createdSpace = createResponse.body

    const deleteResponse = await request(`/api/workspaces/${createdSpace.id}`, { method: 'DELETE' })
    assert.equal(deleteResponse.status, 200)
    assert.equal(deleteResponse.body.some((space) => space.id === createdSpace.id), false)

    const protectedResponse = await request('/api/workspaces/camping', { method: 'DELETE' })
    assert.equal(protectedResponse.status, 400)
    assert.match(protectedResponse.body.error, /cannot be deleted/)
  })

  await runTest('creates, updates, and deletes Markdown notes through the API', async () => {
    const createResponse = await request('/api/notes', {
      method: 'POST',
      body: { title: 'Release notes', folder: 'Planning', content: 'First draft', date: '2026-12-14' },
    })
    assert.equal(createResponse.status, 201)
    assert.equal(createResponse.body.title, 'Release notes')
    assert.equal(createResponse.body.folder, 'Planning')
    assert.equal(createResponse.body.content, 'First draft')
    assert.equal(createResponse.body.date, '2026-12-14')

    const updateResponse = await request(`/api/notes/${createResponse.body.id}`, {
      method: 'PUT',
      body: { title: 'Launch notes', folder: 'Planning/Launch', content: 'Ready to ship' },
    })
    assert.equal(updateResponse.status, 200)
    assert.equal(updateResponse.body.folder, 'Planning/Launch')
    assert.equal(updateResponse.body.filePath, 'Planning/Launch/Launch-notes.md')
    assert.equal(updateResponse.body.content, 'Ready to ship')
    assert.equal(updateResponse.body.date, '2026-12-14')
    const storedNote = await readFile(path.join(dataDirectory, 'spaces', 'camping', 'notes', updateResponse.body.filePath), 'utf8')
    assert.match(storedNote, /date: 2026-12-14/)
    assert.match(storedNote, /Ready to ship/)

    const invalidDateResponse = await request(`/api/notes/${createResponse.body.id}`, {
      method: 'PUT',
      body: { date: '2026-02-30' },
    })
    assert.equal(invalidDateResponse.status, 400)

    const clearDateResponse = await request(`/api/notes/${createResponse.body.id}`, {
      method: 'PUT',
      body: { date: '' },
    })
    assert.equal(clearDateResponse.status, 200)
    assert.equal(clearDateResponse.body.date, undefined)

    const historyResponse = await request(`/api/notes/${createResponse.body.id}/history`)
    assert.equal(historyResponse.status, 200)
    assert.ok(historyResponse.body.length >= 2)
    const originalVersion = historyResponse.body.find((version) => version.content === 'First draft')
    assert.ok(originalVersion)
    const restoreResponse = await request(`/api/notes/${createResponse.body.id}/history/${encodeURIComponent(originalVersion.id)}`, { method: 'POST' })
    assert.equal(restoreResponse.status, 200)
    assert.equal(restoreResponse.body.content, 'First draft')

    const deleteResponse = await request(`/api/notes/${createResponse.body.id}`, { method: 'DELETE' })
    assert.equal(deleteResponse.status, 200)
    assert.equal((await request('/api/workspace')).body.notes.length, 0)
  })

  await runTest('uploads, serves, and removes note attachments', async () => {
    const note = await request('/api/notes', {
      method: 'POST',
      body: { title: 'Attachment test', content: '' },
    })
    const imageBytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 1, 2, 3])
    const upload = await requestRaw(`/api/notes/${note.body.id}/attachments?filename=photo.png`, {
      method: 'POST',
      body: imageBytes,
      contentType: 'image/png',
    })
    assert.equal(upload.status, 201)
    const attachment = JSON.parse(upload.body.toString('utf8'))
    assert.equal(attachment.image, true)
    assert.match(attachment.markdown, /^!\[photo\.png\]\(/)
    assert.equal((await request('/api/workspace')).body.folders.includes('.attachments'), false)

    const download = await requestRaw(attachment.url)
    assert.equal(download.status, 200)
    assert.equal(download.headers['content-type'], 'image/png')
    assert.deepEqual(download.body, imageBytes)

    const jsonBytes = Buffer.from('{"ok":true}')
    const jsonUpload = await requestRaw(`/api/notes/${note.body.id}/attachments?filename=data.json`, {
      method: 'POST',
      body: jsonBytes,
    })
    assert.equal(jsonUpload.status, 201)
    const jsonAttachment = JSON.parse(jsonUpload.body.toString('utf8'))
    assert.equal(jsonAttachment.image, false)
    assert.match(jsonAttachment.markdown, /^\[data\.json\]\(/)
    const jsonDownload = await requestRaw(jsonAttachment.url)
    assert.equal(jsonDownload.status, 200)
    assert.equal(jsonDownload.headers['content-type'], 'application/octet-stream')
    assert.equal(jsonDownload.headers['content-disposition'], 'attachment')
    assert.deepEqual(jsonDownload.body, jsonBytes)

    const arbitraryUpload = await requestRaw(`/api/notes/${note.body.id}/attachments?filename=payload.exe`, {
      method: 'POST',
      body: Buffer.from('download only'),
    })
    assert.equal(arbitraryUpload.status, 201)

    const invalidName = await requestRaw(`/api/notes/${note.body.id}/attachments?filename=..`, {
      method: 'POST',
      body: Buffer.from('invalid'),
    })
    assert.equal(invalidName.status, 400)

    await request(`/api/notes/${note.body.id}`, { method: 'DELETE' })
    assert.equal((await requestRaw(attachment.url)).status, 404)
  })

  await runTest('rejects note paths that escape the notes directory', async () => {
    const response = await request('/api/notes', {
      method: 'POST',
      body: { title: 'Outside note', folder: '../outside' },
    })
    assert.equal(response.status, 400)
    assert.match(response.body.error, /Invalid folder path/)
  })

  await runTest('persists team roles, salaries, linked notes, and investments in project data', async () => {
    const memberDetails = {
      role: 'Project lead',
      salaryAmount: 120000,
      salaryFrequency: 'annual',
      noteIds: ['note-1'],
    }
    const investments = [{
      id: 'investment-1',
      label: 'Workstation',
      amount: 3600,
      usefulLifeMonths: 36,
      startMonth: '2026-12',
    }]
    const liabilities = [{
      id: 'liability-1',
      label: 'Equipment loan',
      balance: 12000,
      monthlyPayment: 350,
      annualRate: 4.5,
      sourceNoteId: 'note-1',
    }]
    const updateResponse = await request('/api/workspace', {
      method: 'PUT',
      body: {
        projects: [{
          id: 'project-1',
          name: 'Research',
          description: '',
          status: 'Planning',
          members: ['Avery'],
          memberDetails: [memberDetails],
          entries: [],
          investments,
          liabilities,
          tasks: [],
        }],
      },
    })
    assert.equal(updateResponse.status, 200)
    const workspace = await request('/api/workspace')
    assert.deepEqual(workspace.body.projects[0].memberDetails[0], memberDetails)
    assert.deepEqual(workspace.body.projects[0].investments, investments)
    assert.deepEqual(workspace.body.projects[0].liabilities, liabilities)
  })
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(stopServer)
