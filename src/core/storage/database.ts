import { type Library } from '../types'

const databaseName = 'flowcue'
const storeName = 'storage'
const libraryKey = 'library'
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(storeName)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close()
      resolve(request.result)
    }
  })
}

let pendingSave: Promise<void> = Promise.resolve()
const empty: Library = { routines: [], sounds: [], history: [], favorites: [], recent: '' }

export async function loadLibrary(): Promise<Library> {
  await pendingSave.catch(() => undefined)
  const db = await openDatabase()
  try {
    return await new Promise<Library>((resolve, reject) => {
      const request = db.transaction(storeName, 'readonly').objectStore(storeName).get(libraryKey)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => resolve(request.result ?? empty)
    })
  } finally {
    db.close()
  }
}

// Read and apply each action inside the write transaction. This lets a timer
// in another window finish without overwriting newly recorded audio here.
type Change = (library: Library) => Library
const unsaved: Change[] = []
export function commitChange(change: Change): Promise<Library> {
  unsaved.push(change)
  const write = async () => {
    const batch = unsaved.slice(0, unsaved.indexOf(change) + 1)
    const db = await openDatabase()
    try {
      return await new Promise<Library>((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite')
        const store = transaction.objectStore(storeName)
        let result: Library
        transaction.oncomplete = () => {
          unsaved.splice(0, batch.length)
          resolve(result)
        }
        transaction.onabort = () => reject(transaction.error)
        const get = store.get(libraryKey)
        get.onsuccess = () => {
          result = batch.reduce((state, fn) => fn(state), get.result ?? empty)
          store.put(result, libraryKey)
        }
      })
    } finally {
      db.close()
    }
  }
  const result = pendingSave.then(write, write)
  pendingSave = result.then(
    () => {},
    () => {},
  )
  return result
}
