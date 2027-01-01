// Bentuk pesan yang sama untuk riwayat dan untuk sambungan langsung
export const messageColumns = `messages.id, messages.event_id, messages.body, messages.sent_at,
  json_build_object('id', users.id, 'name', users.name) AS author`
