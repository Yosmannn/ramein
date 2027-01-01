import { ChevronRight, X } from 'lucide-react'
import { getTimeLabel } from './events.js'
import { t } from './i18n.js'
import { authorName, getMessages, messageText } from './messages.js'

function ChatList({ events, isUnread, chats, countAttendees, onOpen, onClose }) {
  return (
    <aside className="profile-panel" aria-label={t('Your chats')}>
      <div className="profile-header"><div><span className="profile-kicker">{t('Group chats')}</span><h2>{t('Your chats')}</h2></div><button type="button" onClick={onClose} aria-label={t('Close chat list')}><X /></button></div>
      {events.map((event) => {
        const last = event.remote ? event.lastMessage && { author: event.lastMessage.author, text: event.lastMessage.body, mine: event.lastMessage.mine } : getMessages(chats, event.id).at(-1)
        const unread = isUnread(event)
        return (
          <button className={`chat-item ${unread ? 'unread' : ''}`} type="button" key={event.id} onClick={() => onOpen(event.id)}>
            <img src={event.image} alt="" />
            <span className="chat-item-text">
              <strong>{event.title}</strong>
              <span>{last ? `${authorName(last)}: ${messageText(last)}` : t('No messages yet. Say hi!')}</span>
              <small>{getTimeLabel(event)} · {countAttendees(event)} {t('people')}</small>
            </span>
            {unread ? <b className="unread-dot" aria-label={t('New messages')} /> : <ChevronRight />}
          </button>
        )
      })}
    </aside>
  )
}

export default ChatList
