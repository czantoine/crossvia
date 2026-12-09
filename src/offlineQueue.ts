type QueuedMutation = {
  id: string
  key: string
  url: string
  method: string
  body: string
  createdAt: number
}

const databaseName = 'crossvia-sync'
const storeName = 'mutations'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(storeName)) {
        database.createObjectStore(storeName, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function queueMutation(url: string, method: string, body: unknown, key = url) {
  const database = await openDatabase()
  const mutation: QueuedMutation = {
    id: key,
    key,
    url,
    method,
    body: JSON.stringify(body),
    createdAt: Date.now(),
  }
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readwrite')
    transaction.objectStore(storeName).put(mutation)
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
  })
  database.close()
}

export async function flushMutationQueue(onSuccess: () => void) {
  if (!navigator.onLine) return
  const database = await openDatabase()
  const mutations = await new Promise<QueuedMutation[]>((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readonly')
    const request = transaction.objectStore(storeName).getAll()
    request.onsuccess = () => resolve(request.result ?? [])
    request.onerror = () => reject(request.error)
  })

  let failed = false
  for (const mutation of mutations.sort((left, right) => left.createdAt - right.createdAt)) {
    const response = await fetch(mutation.url, {
      method: mutation.method,
      headers: { 'Content-Type': 'application/json' },
      body: mutation.body,
    })
    if (!response.ok) {
      failed = true
      continue
    }
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readwrite')
      transaction.objectStore(storeName).delete(mutation.id)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
    })
  }
  database.close()
  if (!failed) onSuccess()
}
