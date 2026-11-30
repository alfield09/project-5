// Credits for the content shown in the app. The license requires this text to appear (research.md, Sources and credits).
import { useCatalog } from '../catalog/catalogContext'

export default function Attribution() {
  const catalog = useCatalog()
  return (
    <footer>
      <h2>Credits</h2>
      {catalog.sources.map((source) => (
        <p key={source.id}>{source.attribution}</p>
      ))}
    </footer>
  )
}
