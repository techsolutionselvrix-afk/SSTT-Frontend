import { afterEach, expect, it, vi } from 'vitest'
import { createStore } from '../services/store'
import { randomUnavailable, uuidV4 } from './uuid'

afterEach(() => vi.unstubAllGlobals())

it('prefers the native method with its original receiver', () => {
  const source = {
    randomUUID() {
      expect(this).toBe(source)
      return '12345678-1234-4000-8000-123456789abc'
    },
    getRandomValues: vi.fn(),
  }
  vi.stubGlobal('crypto', source)
  expect(uuidV4()).toBe('12345678-1234-4000-8000-123456789abc')
  expect(source.getRandomValues).not.toHaveBeenCalled()
})

it('formats 16 random bytes with v4 and RFC variant bits and preserves leading zeroes', () => {
  const source = {
    getRandomValues(bytes: Uint8Array) {
      expect(this).toBe(source)
      expect(bytes).toHaveLength(16)
      bytes.set([0, 1, 2, 3, 4, 5, 0xfe, 7, 0x7f, 9, 10, 11, 12, 13, 14, 15])
      return bytes
    },
  }
  vi.stubGlobal('crypto', source)
  expect(uuidV4()).toBe('00010203-0405-4e07-bf09-0a0b0c0d0e0f')
})

it('falls back to secure bytes when the native method throws', () => {
  vi.stubGlobal('crypto', {
    randomUUID() {
      throw new Error('Restricted')
    },
    getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto),
  })
  const ids = new Set(Array.from({ length: 128 }, () => uuidV4()))
  expect(ids.size).toBe(128)
  for (const id of ids)
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
})

it('fails closed without random bytes and never publishes a partial sign-in', async () => {
  for (const source of [
    undefined,
    {},
    {
      getRandomValues() {
        throw new Error('Unavailable')
      },
    },
  ]) {
    vi.stubGlobal('crypto', source)
    expect(uuidV4).toThrow(randomUnavailable)
    const store = createStore()
    for (const id of ['ADMIN', 'CL-101']) {
      await expect(store.auth.enter(id)).rejects.toThrow(randomUnavailable)
      expect(store.get().session).toBeUndefined()
      expect(store.get().data.attendance).toEqual([])
    }
  }
})
