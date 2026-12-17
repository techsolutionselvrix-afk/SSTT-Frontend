import { type Session, type Data, type EndReason, uid } from './model'
import { uuidV4 } from './uuid'
import { instant, policy } from './addons'

// Closed tabs cannot run their own timer. Only close records with a known deadline.
export function expireSessions(d: Data, now: number) {
  for (const row of d.attendance) {
    if (!row.end && row.expires !== undefined && now >= row.expires)
      row.end = { id: uid('END'), at: instant(row.expires), reason: 'Expired' }
  }
  if (d.resume && now >= d.resume.expires) delete d.resume
}
export function startSession(d: Data, role: Session['role'], id: string, now: number): Session {
  expireSessions(d, now)
  const expires = now + policy.sessionLifetime
  const person = d.clients.find((c) => c.id === id)
  const sessionId = 'SESSION-' + uuidV4()
  d.attendance.unshift({
    id: sessionId,
    user: id,
    name: person?.name ?? d.settings.admin,
    role,
    expires,
    login: { id: uid('SIGNIN'), at: instant(now) },
  })
  return { version: 2, sessionId, role, id, epoch: person?.epoch ?? 0, expires }
}
export function endSessions(
  d: Data,
  reason: EndReason,
  now: number,
  scope: { sessionId: string } | { user: string; except?: string },
) {
  expireSessions(d, now)
  for (const row of d.attendance) {
    if (row.end) continue
    if ('user' in scope ? row.user === scope.user && row.id !== scope.except : row.id === scope.sessionId)
      row.end = { id: uid('END'), at: instant(now), reason }
  }
  if (d.resume && !matchesSession(d, d.resume)) delete d.resume
}
export function matchesSession(d: Data, s: Session) {
  return (
    s.version === 2 &&
    Number.isFinite(s.expires) &&
    d.attendance.some(
      (row) => row.id === s.sessionId && row.user === s.id && row.role === s.role && !row.end,
    ) &&
    (s.role === 'admin'
      ? s.id === 'ADMIN' && !s.locked
      : s.role === 'client' && d.clients.some((c) => c.id === s.id && !c.locked && c.epoch === s.epoch))
  )
}
