export const randomUnavailable =
  'Secure random numbers are unavailable. Open SSTT in an updated browser over HTTPS and try again.'

export function canGenerateUuid() {
  // Test the provider before restoring a session that may need an immediate expiry event.
  try {
    uuidV4()
    return true
  } catch {
    return false
  }
}

export function uuidV4(): string {
  const source = globalThis.crypto
  if (typeof source?.randomUUID === 'function') {
    try {
      return source.randomUUID()
    } catch {
      // Some embedded browsers expose the method but restrict its use.
    }
  }

  // Non-secure LAN origins can still provide cryptographically random bytes.
  if (typeof source?.getRandomValues !== 'function') throw new Error(randomUnavailable)
  const bytes = new Uint8Array(16)
  try {
    source.getRandomValues(bytes)
  } catch {
    throw new Error(randomUnavailable)
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}
