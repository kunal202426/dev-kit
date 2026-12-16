import { useProgress } from '../lib/progress'

export function MarkNoteLine({ id }: { id: string }) {
  const { noteFor } = useProgress()
  const note = noteFor(id)
  if (!note?.reason) return null

  return (
    <p className="mark-note">
      <span className="font-semibold">{note.by === 'claude' ? 'Claude' : 'You'}</span>
      <span aria-hidden="true">·</span>
      <time dateTime={note.at}>{new Date(note.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</time>
      <span aria-hidden="true">·</span>
      <span className="min-w-0 break-words">{note.reason}</span>
      {note.proof && <code className="min-w-0 break-all">{note.proof}</code>}
    </p>
  )
}
