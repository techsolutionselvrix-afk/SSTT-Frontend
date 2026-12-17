import { useState, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import {
  api,
  Banner,
  DateField,
  Field,
  Form,
  Empty,
  Pill,
  useTask,
  useApp,
  SearchBox,
  useMobile,
} from '../app/ui'
import { clientMenu } from '../app/nav'
import {
  check,
  faq,
  validDay,
  afterHours,
  escalation,
  unread,
  availability,
  isOpen,
  hoursText,
  dateLabel,
  uid,
  type Notice,
  type Message,
} from '../domain/model'
function Notices() {
  const { d } = useApp(),
    { run, error } = useTask(),
    [n, set] = useState<Notice>({
      title: '',
      message: '',
      id: '',
      channel: 'Both',
      section: 'home',
      dismissible: true,
      hidden: [],
      published: false,
    })
  return (
    <div className="two">
      <section>
        <h2>New notice</h2>
        <Form
          label="Save draft"
          save={() => api.notices.save({ ...n, id: uid('N') })}
          done={() => set({ ...n, title: '', message: '' })}
        >
          <label>
            Title
            <input
              required
              maxLength={70}
              value={n.title}
              onChange={(e) => set({ ...n, title: e.target.value })}
            />
          </label>
          <label>
            Message
            <textarea
              required
              maxLength={300}
              value={n.message}
              onChange={(e) => set({ ...n, message: e.target.value })}
            />
          </label>
          <label>
            Channel
            <select value={n.channel} onChange={(e) => set({ ...n, channel: e.target.value })}>
              {['Both', 'Website', 'Mobile App'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Section
            <select value={n.section} onChange={(e) => set({ ...n, section: e.target.value })}>
              <option>All</option>
              {clientMenu.map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={n.dismissible}
              onChange={(e) => set({ ...n, dismissible: e.target.checked })}
            />{' '}
            Allow dismissal
          </label>
          {n.title && <Banner n={n} />}
        </Form>
      </section>
      <section>
        <h2>Notice flyers</h2>
        {error}
        {d.notices.map((x) => (
          <article key={x.id}>
            <Banner n={x} />
            <small>
              {x.channel} · {x.section} · {x.published ? 'Published' : 'Draft'}
            </small>
            <div className="line">
              <button
                onClick={() => {
                  if (!x.published || confirm('Unpublish notice?'))
                    run(() => api.notices.save({ ...x, published: !x.published, hidden: [] }))
                }}
              >
                {x.published ? 'Unpublish' : 'Publish'}
              </button>
              <button
                className="danger"
                onClick={() => {
                  if (confirm('Delete this notice?')) run(() => api.notices.remove(x.id))
                }}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
        {!d.notices.length && <Empty />}
      </section>
    </div>
  )
}
function isClosureReply(message?: Message) {
  return message?.by === 'System' && message.text === afterHours
}
function Support() {
  const { d, admin, c } = useApp(),
    [id, set] = useState(c?.id ?? d.clients[0].id),
    [search, find] = useState(''),
    [time, tick] = useState(Date.now),
    [key, clear] = useState(0),
    { run, error } = useTask(),
    mobile = useMobile()
  useEffect(() => {
    if (!isOpen(d.settings)) return
    const start = d.messages.findLast(
      (m) => m.client === id && (m.by === 'Admin' || m.start !== undefined),
    )?.start
    if (start === undefined) return
    const elapsed = Date.now() + d.settings.advance * 60000 - start
    const until = (elapsed < 600000 ? 600000 : 1200000) - elapsed
    if (until <= 0) return
    const t = window.setTimeout(() => tick(Date.now()), Math.min(until + 10, 2147483647))
    return () => clearTimeout(t)
  }, [id, d.messages, d.settings, time])
  const messages = d.messages.filter((m) => m.client === id),
    open = isOpen(d.settings),
    source = mobile ? 'Mobile App' : 'Website'
  const level = escalation(messages, Date.now() + d.settings.advance * 60000)
  const send = (v: string) => api.support.send(id, v, admin ? messages.at(-1)?.source || source : source)
  const clients = d.clients.filter((c) =>
    (
      c.id +
      c.name +
      d.messages
        .filter((m) => m.client === c.id)
        .map((m) => m.source)
        .join('')
    )
      .toLowerCase()
      .includes(search.toLowerCase()),
  )
  return (
    <div className="two">
      <section>
        {admin ? (
          <>
            <h2>Conversations</h2>
            <SearchBox value={search} set={find} label="Search client or source" />
            {clients.map((x) => {
              const ms = d.messages.filter((m) => m.client === x.id)
              return (
                <button className="row full" aria-pressed={x.id === id} key={x.id} onClick={() => set(x.id)}>
                  {x.name} · {x.id}
                  <small>
                    {ms.length ? ms.at(-1)?.source + ' · ' + unread(ms) + ' unread' : 'No messages'}
                  </small>
                </button>
              )
            })}
            {!clients.length && <Empty />}
          </>
        ) : (
          <>
            <h2>24/7 help</h2>
            <p>Choose a question for an instant local answer.</p>
            {Object.keys(faq).map((q) => (
              <button key={q} className="row full" onClick={() => run(() => send(q), '')}>
                {q}
              </button>
            ))}
            {error}
            <p>Other questions go to the simulated inbox.</p>
            <details>
              <summary>Preview WhatsApp escalation</summary>
              <p>
                Request a support conversation with SSTT. No client or request details included. Sending is
                disabled.
              </p>
            </details>
            <small>External WhatsApp messaging is unavailable.</small>
            <small>{d.settings.contact} · Approval and consent required</small>
          </>
        )}
      </section>
      <section>
        <div className="row">
          <h2>{admin ? id : 'Support chat'}</h2>
          <Pill>{unread(messages) ? 'Pending' : 'Resolved'}</Pill>
        </div>
        <small>{availability(d.settings)} · Demo inbox</small>
        {!open && !isClosureReply(messages.at(-1)) && <p>{afterHours}</p>}
        {messages.map((m, i) => (
          <div key={id + i} className="message">
            <small>
              {m.by} · {m.source} · {dateLabel(m.at)}
            </small>
            {isClosureReply(m) && (open || i !== messages.length - 1) ? (
              <details>
                <summary>Earlier after-hours reply</summary>
                <p>{m.text}</p>
              </details>
            ) : (
              m.text
            )}
          </div>
        ))}
        {open && !!level && (
          <div className="banner">
            {level === 10
              ? '10 min · Follow-up pending'
              : '10 min · Follow-up pending / 20 min · Escalation preview available'}{' '}
            · No external contact
          </div>
        )}
        <Form
          key={id + key}
          label={admin ? 'Reply and resolve' : 'Send to support'}
          save={(f) => send(f.text)}
          done={() => clear(key + 1)}
          success=""
        >
          <Field label="Message" name="text" hint="Fictional details only" />
        </Form>
      </section>
    </div>
  )
}
function DemoDate({ initial }: { initial: string }) {
  const [day, setDay] = useState(initial)
  return <DateField label="Demo date" name="day" value={day} set={setDay} />
}
function Settings() {
  const { d } = useApp(),
    s = d.settings,
    { run, error } = useTask()
  return (
    <div className="two">
      <section>
        <h2>Availability · {availability(s)}</h2>
        <small>{hoursText(s)}</small>
        <Form
          key={JSON.stringify({ ...s, advance: 0 })}
          label="Save settings"
          save={(f) => {
            const override = !!f.override
            check(
              f.holidays
                .split(/[,\s]+/)
                .filter(Boolean)
                .every(validDay),
              'Use YYYY-MM-DD for holidays.',
            )
            check(!override || f.reason.trim(), 'Provide an override reason.')
            if (override !== s.override || !!f.enabled !== s.enabled)
              check(
                confirm(
                  !f.enabled
                    ? 'Pause demo requests and live support? Go Live Now only applies while the platform is enabled.'
                    : override
                      ? 'Enable Go Live Now for demo requests and help until switched off? ' + f.reason
                      : 'Apply the scheduled demo availability settings?',
                ),
                'No change.',
              )
            return api.settings.save({
              ...s,
              admin: f.admin,
              contact: f.contact,
              day: f.day,
              time: f.time,
              opens: f.opens,
              closes: f.closes,
              holidays: f.holidays,
              override,
              reason: f.reason,
              enabled: !!f.enabled,
            })
          }}
        >
          <label>
            <input type="checkbox" name="enabled" defaultChecked={s.enabled} /> Platform enabled
          </label>
          <div className="pair schedule">
            <DemoDate initial={s.day} />
            <Field label="Time (IST)" name="time" type="time" value={s.time} />
            <Field label="Mon–Sat opens" name="opens" type="time" value={s.opens} />
            <Field label="Closes" name="closes" type="time" value={s.closes} />
          </div>
          <Field
            name="holidays"
            label="Holidays (comma-separated dates)"
            optional
            value={s.holidays}
            hint="YYYY-MM-DD"
          />
          <label>
            <input type="checkbox" name="override" defaultChecked={s.override} /> Go Live Now
          </label>
          <small>
            Demo only. Overrides normal hours, Sundays and holidays until disabled or reset. Login locks and
            suspensions still apply.
          </small>
          <Field name="reason" label="Override reason" optional value={s.reason} />
          <Field name="admin" label="Operator display name" value={s.admin} />
          <Field name="contact" label="Inactive support placeholder" value={s.contact} />
        </Form>
      </section>
      <section>
        <h2>Demo controls</h2>
        <p>The IST clock is fixed until edited. Support follow-ups use elapsed time.</p>
        <div className="line">
          <button
            onClick={() =>
              run(
                () => api.settings.save({ ...s, advance: s.advance + 10 }),
                'Support advanced by 10 minutes',
              )
            }
          >
            Advance support 10 min
          </button>
          <button
            className="danger"
            onClick={() => {
              if (confirm('Reset all SSTT demo records and preferences?')) run(api.settings.reset)
            }}
          >
            Reset demo data
          </button>
        </div>
        {error}
        <h3>Audit events</h3>
        {!d.audit.length && <Empty />}
        {d.audit.map((e, i) => (
          <div className="timeline" key={i}>
            {e.text}
            <small>{dateLabel(e.at)}</small>
          </div>
        ))}
      </section>
    </div>
  )
}
export default function Communications() {
  const path = useLocation().pathname.split('/')[2],
    { d } = useApp()
  if (path === 'settings') return <Settings />
  if (path === 'notices') return <Notices />
  if (path === 'policies')
    return (
      <section>
        <h2>Demo policies</h2>
        <p>
          Referral accounts only. New requests are scheduled Monday through Saturday from {d.settings.opens}{' '}
          to {d.settings.closes} IST, excluding configured holidays. Support history and local FAQs remain
          available.
        </p>
        <h3>Documents and privacy</h3>
        <p>
          Use sample references and fictional receipts only. Never enter personal information, real passwords,
          wallet details or proof of payment. Demo records remain in this browser until reset.
        </p>
        <p>
          Refund, guarantee, privacy, security and legal terms await client approval. No eligibility or
          delivery promises apply.
        </p>
      </section>
    )
  return <Support />
}
