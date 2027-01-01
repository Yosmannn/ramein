import { useEffect, useRef } from 'react'
import { ArrowLeft, Check, Info, Plus, Send } from 'lucide-react'
import { getTimeLabel } from './events.js'
import { t } from './i18n.js'
import { authorName, formatSentAt, messageText } from './messages.js'

function ChatPanel({ event, messages, count, draft, vote, onDraft, onSend, onVote, onClose, onOpenDetail, onNotice }) {
  const chatScroll = useRef(null)
  useEffect(() => {
    chatScroll.current.scrollTop = chatScroll.current.scrollHeight
  }, [messages.length])

  const send = (message) => {
    onSend({ author: 'You', at: Date.now(), ...message, mine: true })
  }
  const submit = (submitted) => {
    submitted.preventDefault()
    const text = draft.trim()
    if (!text) return
    send({ text })
    onDraft('')
  }
  const attachFile = (change) => {
    const file = change.target.files?.[0]
    if (!file) return
    send({ text: file.name, attachment: file.name })
    change.target.value = '' // supaya file yang sama bisa dipilih lagi
    onNotice(t('{name} attached', { name: file.name }))
  }
  const sharePlan = () => {
    send({ text: t('Planning update: meet at the main entrance, then decide the next stop together.') })
    onNotice(t('Plan shared with the group'))
  }

  return (
    <aside className="chat-panel open" aria-label={t('Event group chat')}>
      <header className="chat-header"><button className="chat-back" type="button" onClick={onClose} aria-label={t('Close chat')}><ArrowLeft /></button><div className="chat-event-info"><span className="chat-live-dot" /><div><strong>{event.title}</strong><span>{t('{n} people joined', { n: count })}</span></div></div><button className="chat-more" type="button" aria-label={t('Event details')} title={t('Event details')} onClick={onOpenDetail}><Info /></button></header>
      <section className="chat-plan"><div className="chat-plan-heading"><span>{t('Planning')}</span><button type="button" onClick={sharePlan}>{t('Share plan')}</button></div><div className="plan-item"><span className="plan-time">{getTimeLabel(event)}</span><span>{t('Meet at')} {event.location}</span></div><div className="plan-poll"><span>{t('Are you joining?')}</span><div>{['Going', 'Maybe', 'Can’t yet'].map((option) => <button type="button" key={option} className={vote === option ? 'selected' : ''} onClick={() => onVote(option)}>{t(option)}</button>)}</div></div></section>
      <div className="chat-messages" ref={chatScroll}><div className="chat-day">{t('Messages')}</div>{messages.map((message, index) => (
        <div className={`chat-message ${message.mine ? 'mine' : 'theirs'}`} key={index}>
          <span className="chat-author">{authorName(message)}</span>
          <div className={`chat-bubble ${message.attachment ? 'with-attachment' : ''}`}>{message.attachment && <span className="attachment-label">{t('Attachment')}</span>}<span>{messageText(message)}</span></div>
          <span className={`chat-time ${message.mine ? 'with-receipt' : ''}`}>
            {formatSentAt(message.at)}
            {message.mine && <Check aria-label={t('Sent')} />}
          </span>
        </div>
      ))}</div>
      <form className="chat-composer" onSubmit={submit}><label className="chat-add"><Plus /><input className="file-input" type="file" onChange={attachFile} aria-label={t('Add attachment')} /></label><input value={draft} onChange={(change) => onDraft(change.target.value)} type="text" maxLength={1000} placeholder={t('Message the group')} aria-label={t('Chat message')} /><button type="submit" className="chat-send" aria-label={t('Send message')}><Send /></button></form>
    </aside>
  )
}

export default ChatPanel
