import { useState } from 'react'
import { DateField, Empty, Filter, Pill, SearchBox, useApp } from '../app/ui'
import { ist } from '../domain/addons'

export default function Attendance() {
  const { d, admin } = useApp()
  const [role, setRole] = useState('All roles'),
    [query, search] = useState(''),
    [day, setDay] = useState('')
  if (!admin) return null
  const rows = d.attendance.filter(
    (r) =>
      (role === 'All roles' || role.toLowerCase() === r.role) &&
      r.login.at.startsWith(day) &&
      (r.name + ' ' + r.user).toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <section>
      <div className="row">
        <h2>Sign-in sessions · {rows.length}</h2>
        <small>Local demo · IST</small>
      </div>
      <div className="session-filters">
        <SearchBox label="Search name or ID" value={query} set={search} />
        <Filter label="Role" options={['All roles', 'Admin', 'Client']} value={role} set={setRole} />
        <DateField label="Login date" value={day} set={setDay} clearable />
      </div>
      <small>
        Active means no end event has been recorded. PIN unlocks and closing a tab do not count as sign-ins or
        sign-outs.
      </small>
      {rows.length ? (
        <div>
          <div className="session-row session-head">
            <b>User Name / ID</b>
            <b>Login Date &amp; Time</b>
            <b>Logout Date &amp; Time</b>
            <b>Status</b>
          </div>
          {rows.map((r) => (
            <article key={r.id} className="session-row">
              <div>
                <small className="session-key">User Name / ID</small>
                <b>{r.name}</b>
                <small>
                  {r.user} · {r.role === 'client' ? 'Client' : 'Admin'}
                </small>
              </div>
              <div>
                <small className="session-key">Login Date &amp; Time</small>
                <time dateTime={r.login.at}>{ist(r.login.at)}</time>
              </div>
              <div>
                <small className="session-key">Logout Date &amp; Time</small>
                {r.end?.reason === 'Signed out' ? <time dateTime={r.end.at}>{ist(r.end.at)}</time> : '—'}
              </div>
              <div>
                <Pill>{!r.end ? 'Active' : r.end.reason === 'Signed out' ? 'Logged out' : 'Ended'}</Pill>
                {r.end && r.end.reason !== 'Signed out' && (
                  <small>
                    {r.end.reason} · {ist(r.end.at)}
                  </small>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty />
      )}
    </section>
  )
}
