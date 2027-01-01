import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, Check, CheckCheck, Clock, Info, RotateCw, Send } from 'lucide-react'
import { getTimeLabel } from './events.js'
import { t } from './i18n.js'
import { formatSentAt } from './messages.js'
import { useLiveChat } from './useLiveChat.js'

// Obrolan acara yang terbit di server: semua peserta melihat pesan yang sama
function LiveChat({ event, session, call, count, draft, onDraft, onUnsent, onSeen, onClose, onOpenDetail }) {
  const { messages, hasOlder, loadOlder, readers, markRead, loadReaders, pending, status, loaded, unreachable, send, resend } = useLiveChat({ eventId: event.id, token: session.token, userId: session.user.id, call, onUnsent })
  const scroller = useRef(null)
  const atBottom = useRef(true)
  const [unseen, setUnseen] = useState(false) // ada pesan baru di bawah, sementara pengguna membaca pesan lama
  const last = messages.at(-1)?.id
  useEffect(() => {
    // yang sedang membaca pesan lama tidak ditarik ke bawah
    if (atBottom.current) scroller.current.scrollTop = scroller.current.scrollHeight
    else setUnseen(true)
  }, [last, pending.length])
  // dianggap terbaca begitu tampil di obrolan yang sedang terbuka
  useEffect(() => {
    const mark = () => { if (last && document.visibilityState === 'visible') { onSeen(event.id, last); markRead(last) } }
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [event.id, last, loaded, onSeen, markRead])
  const [openId, setOpenId] = useState(null) // pesanku yang rincian pembacanya sedang dibuka
  const others = readers.filter((reader) => reader.id !== session.user.id)
  const readBy = (id) => others.filter((reader) => reader.last_read_id >= id)
  // yang bergabung setelah pesannya dikirim tidak ditunggu
  const isReadByAll = (message) => readBy(message.id).length > 0
    && others.every((reader) => reader.last_read_id >= message.id || new Date(reader.joined_at) > new Date(message.sent_at))
  const newestMine = messages.findLast((message) => message.author.id === session.user.id)
  const waitingForReaders = Boolean(newestMine) && !isReadByAll(newestMine)
  // tanda dibaca bisa datang dari salinan server lain, jadi dicek berkala selama masih ada yang belum membaca
  useEffect(() => {
    if (!waitingForReaders || status === 'closed') return undefined
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') loadReaders() }, 10000)
    return () => window.clearInterval(timer)
  }, [waitingForReaders, status, loadReaders])
  // pesan lama ditambahkan di atas, tapi yang sedang dibaca tetap di tempatnya
  const [loadingOlder, setLoadingOlder] = useState(false)
  const keepFromBottom = useRef(null)
  const showOlder = async () => {
    setLoadingOlder(true)
    keepFromBottom.current = scroller.current.scrollHeight - scroller.current.scrollTop
    try { await loadOlder() } catch { keepFromBottom.current = null }
    setLoadingOlder(false)
  }
  const first = messages[0]?.id
  useLayoutEffect(() => {
    if (keepFromBottom.current === null) return
    scroller.current.scrollTop = scroller.current.scrollHeight - keepFromBottom.current
    keepFromBottom.current = null
  }, [first])
  // rincian pembaca di pesan terbawah jangan sampai tersembunyi
  useEffect(() => {
    if (openId !== null) scroller.current.querySelector('.chat-readers')?.scrollIntoView({ block: 'nearest' })
  }, [openId])
  const onScroll = () => {
    const box = scroller.current
    atBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80
    if (atBottom.current) setUnseen(false)
  }
  // kotak pesan memanjang mengikuti isinya, paling banyak sekitar lima baris
  const box = useRef(null)
  useLayoutEffect(() => {
    box.current.style.height = 'auto'
    box.current.style.height = `${Math.min(box.current.scrollHeight + 2, 130)}px`
  }, [draft])
  // di komputer Enter mengirim dan Shift+Enter membuat baris baru; di HP Enter selalu baris baru
  const onKeyDown = (press) => {
    if (press.key !== 'Enter' || press.shiftKey || press.nativeEvent.isComposing || window.matchMedia('(pointer: coarse)').matches) return
    press.preventDefault()
    press.currentTarget.form.requestSubmit()
  }
  const submit = (submitted) => {
    submitted.preventDefault()
    const text = draft.trim()
    if (!text || status === 'closed') return
    atBottom.current = true
    send(text)
    onDraft('')
  }

  return (
    <aside className="chat-panel live-chat open" aria-label={t('Event group chat')}>
      <header className="chat-header"><button className="chat-back" type="button" onClick={onClose} aria-label={t('Close chat')}><ArrowLeft /></button><div className="chat-event-info"><span className={`chat-live-dot ${status === 'live' ? '' : 'waiting'}`} /><div><strong>{event.title}</strong><span role="status">{status === 'live' ? t('{n} people joined', { n: count }) : t(status === 'closed' ? 'Chat closed' : 'Connecting…')}</span></div></div><button className="chat-more" type="button" aria-label={t('Event details')} title={t('Event details')} onClick={onOpenDetail}><Info /></button></header>
      <section className="chat-plan"><div className="plan-item"><span className="plan-time">{getTimeLabel(event)}</span><span>{t('Meet at')} {event.location}</span></div></section>
      <div className="chat-messages" ref={scroller} onScroll={onScroll}>
        {status === 'closed' ? <p className="chat-empty">{t('This chat is closed. The event was deleted, or you are no longer a participant.')}</p>
          : !messages.length && !pending.length && <p className="chat-empty">{t(loaded ? 'No messages yet. Say hi!' : unreachable ? 'Messages can’t be loaded right now. They will appear once you’re connected.' : 'Loading messages…')}</p>}
        {hasOlder && <button className="chat-older" type="button" disabled={loadingOlder} onClick={showOlder}>{t(loadingOlder ? 'Loading messages…' : 'Show older messages')}</button>}
        {messages.map((message) => {
          const mine = message.author.id === session.user.id
          const read = mine ? readBy(message.id) : []
          return (
            <div className={`chat-message ${mine ? 'mine' : 'theirs'}`} key={message.id}>
              <span className="chat-author">{mine ? t('You') : message.author.name}</span>
              {mine
                ? <button className="chat-bubble" type="button" aria-expanded={openId === message.id} onClick={() => setOpenId(openId === message.id ? null : message.id)}><span>{message.body}</span></button>
                : <div className="chat-bubble"><span>{message.body}</span></div>}
              <span className={`chat-time ${mine ? 'with-receipt' : ''}`}>{formatSentAt(message.sent_at)}{mine && (isReadByAll(message) ? <CheckCheck className="read" aria-label={t('Read by everyone')} /> : <Check aria-label={t('Sent')} />)}</span>
              {openId === message.id && <span className="chat-readers">{read.length ? t('Read by {names}', { names: read.map((reader) => reader.name).join(', ') }) : t(others.length ? 'Nobody has read this yet' : 'Nobody else has joined yet')}</span>}
            </div>
          )
        })}
        {pending.map((item) => (
          <div className="chat-message mine" key={item.key}>
            <span className="chat-author">{t('You')}</span>
            <div className="chat-bubble"><span>{item.body}</span></div>
            {item.failed && status === 'closed' ? <span className="chat-time with-receipt">{t('Not sent')}</span> : item.failed
              ? <button className="chat-failed" type="button" onClick={() => resend(item.key)}><RotateCw /> {t('Not sent. Tap to try again')}</button>
              : <span className="chat-time with-receipt"><Clock aria-label={t('Sending')} /></span>}
          </div>
        ))}
      </div>
      {unseen && <button className="chat-unseen" type="button" onClick={() => { scroller.current.scrollTop = scroller.current.scrollHeight }}><ArrowDown /> {t('New messages')}</button>}
      <form className="chat-composer" onSubmit={submit}><textarea ref={box} rows={1} value={draft} onChange={(change) => onDraft(change.target.value)} onKeyDown={onKeyDown} maxLength={1000} disabled={status === 'closed'} placeholder={t('Message the group')} aria-label={t('Chat message')} /><button type="submit" className="chat-send" aria-label={t('Send message')}><Send /></button></form>
    </aside>
  )
}

export default LiveChat
