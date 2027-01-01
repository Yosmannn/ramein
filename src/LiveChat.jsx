import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, Check, Clock, Info, RotateCw, Send } from 'lucide-react'
import { getTimeLabel } from './events.js'
import { t } from './i18n.js'
import { formatSentAt } from './messages.js'
import { useLiveChat } from './useLiveChat.js'

// Obrolan acara yang terbit di server: semua peserta melihat pesan yang sama
function LiveChat({ event, session, call, count, draft, onDraft, onUnsent, onSeen, onClose, onOpenDetail }) {
  const { messages, pending, status, loaded, unreachable, send, resend } = useLiveChat({ eventId: event.id, token: session.token, userId: session.user.id, call, onUnsent })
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
    const mark = () => { if (last && document.visibilityState === 'visible') onSeen(event.id, last) }
    mark()
    document.addEventListener('visibilitychange', mark)
    return () => document.removeEventListener('visibilitychange', mark)
  }, [event.id, last, onSeen])
  const onScroll = () => {
    const box = scroller.current
    atBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80
    if (atBottom.current) setUnseen(false)
  }
  const submit = (submitted) => {
    submitted.preventDefault()
    const text = draft.trim()
    if (!text) return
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
        {messages.map((message) => {
          const mine = message.author.id === session.user.id
          return (
            <div className={`chat-message ${mine ? 'mine' : 'theirs'}`} key={message.id}>
              <span className="chat-author">{mine ? t('You') : message.author.name}</span>
              <div className="chat-bubble"><span>{message.body}</span></div>
              <span className={`chat-time ${mine ? 'with-receipt' : ''}`}>{formatSentAt(message.sent_at)}{mine && <Check aria-label={t('Sent')} />}</span>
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
      <form className="chat-composer" onSubmit={submit}><input value={draft} onChange={(change) => onDraft(change.target.value)} type="text" maxLength={1000} disabled={status === 'closed'} placeholder={t('Message the group')} aria-label={t('Chat message')} /><button type="submit" className="chat-send" aria-label={t('Send message')}><Send /></button></form>
    </aside>
  )
}

export default LiveChat
