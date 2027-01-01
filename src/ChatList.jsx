import { ChevronRight, X } from 'lucide-react'
import { getTimeLabel } from './events.js'
import { t } from './i18n.js'
import { authorName, getMessages, messageText } from './messages.js'

function ChatList({ events, chats, countAttendees, onOpen, onClose }) {
  return (
    <aside className="profile-panel" aria-label={t('Your chats')}>
      <div className="profile-header"><div><span className="profile-kicker">{t('Group chats')}</span><h2>{t('Your chats')}</h2></div><button type="button" onClick={onClose} aria-label={t('Close chat list')}><X /></button></div>
      {events.map((event) => {
        const last = getMessages(chats, event.id).at(-1)
        return (
          <button className="chat-item" type="button" key={event.id} onClick={() => onOpen(event.id)}>
            <img src={event.image} alt="" />
            <span className="chat-item-text">
              <strong>{event.title}</strong>
              <span>{last ? `${authorName(last)}: ${messageText(last)}` : t(event.remote ? 'Open to see the messages' : 'No messages yet. Say hi!')}</span>
              <small>{getTimeLabel(event)} · {countAttendees(event)} {t('people')}</small>
            </span>
            <ChevronRight />
          </button>
        )
      })}
    </aside>
  )
}

export default ChatList
