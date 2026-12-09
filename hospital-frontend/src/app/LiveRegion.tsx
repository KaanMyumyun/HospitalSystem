import { useAnnouncement } from './announce'

export function LiveRegion() {
  const { text, id } = useAnnouncement()
  return (
    <div className="visually-hidden" aria-live="polite" aria-atomic="true">
      <span key={id}>{text}</span>
    </div>
  )
}
