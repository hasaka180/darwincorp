import 'server-only'
import { getStore } from '@netlify/blobs'

/**
 * Private key/value storage for the Maps checker: Netlify Blobs when deployed, memory in local
 * development. Conditional writes make the spending cap and per-visitor limits hold when several
 * function instances run at once.
 */
type Condition = { onlyIfNew: true } | { onlyIfMatch: string }
type KV = {
  read<T>(key: string): Promise<{ data: T; etag: string } | null>
  write(key: string, value: unknown, condition?: Condition): Promise<boolean>
}

const local = globalThis as typeof globalThis & { __mapsStore?: Map<string, { data: string; etag: string }> }

const memory: KV = {
  async read<T>(key: string) {
    const hit = (local.__mapsStore ??= new Map()).get(key)
    return hit ? { data: JSON.parse(hit.data) as T, etag: hit.etag } : null
  },
  async write(key, value, condition) {
    const map = (local.__mapsStore ??= new Map())
    const hit = map.get(key)
    if (condition && 'onlyIfNew' in condition && hit) return false
    if (condition && 'onlyIfMatch' in condition && hit?.etag !== condition.onlyIfMatch) return false
    map.set(key, { data: JSON.stringify(value), etag: crypto.randomUUID() })
    return true
  },
}

function blobs(): KV {
  const store = getStore({ name: 'maps-checker', consistency: 'strong' })
  return {
    async read<T>(key: string) {
      const hit = await store.getWithMetadata(key, { type: 'json' })
      return hit ? { data: hit.data as T, etag: hit.etag ?? '' } : null
    },
    async write(key, value, condition) {
      const { modified } = await store.setJSON(key, value, condition)
      return modified
    },
  }
}

// Deployed, a missing Blobs context throws: memory there would quietly forget the spending cap.
export const kv = (): KV =>
  process.env.NODE_ENV !== 'production' || process.env.MAPS_MEMORY_STORE === '1' ? memory : blobs()

/**
 * Read, change and write back one key, retrying if another request got there first.
 * `change` returns null to leave the value alone; the result says whether it was written.
 */
export async function update<T>(key: string, initial: T, change: (value: T) => T | null): Promise<boolean> {
  const store = kv()
  for (let attempt = 0; attempt < 8; attempt++) {
    const hit = await store.read<T>(key)
    const next = change(hit ? hit.data : initial)
    if (next === null) return false
    if (await store.write(key, next, hit ? { onlyIfMatch: hit.etag } : { onlyIfNew: true })) return true
    await new Promise(r => setTimeout(r, 20 + Math.random() * 80))
  }
  throw new Error(`Could not update ${key}: too many concurrent writes`)
}
