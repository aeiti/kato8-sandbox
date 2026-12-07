import StudioBioGallery from '../components/StudioBioGallery'
import DesignedBioCard from '../components/DesignedBioCard'
import '../styles/studio-bios.css'

/**
 * Studio Bios — designer cards (`/studio-bios-designed`). Same people and team
 * sections as `/studio-bios-coded`, but each card is the studio's finished frame
 * image with the person's photo in the art window, and flips to its back
 * on click. Data lives in `src/data/studioBios.js`.
 */
export default function StudioBiosDesignedPage() {
  return (
    <section className="sb-page">
      <div className="sb-heading">
        <h1 className="sb-heading__title">Meet the Studio</h1>
        <p className="sb-heading__description">
          Every member of the team on their own trading card — grouped by Studio, USB, Last
          Light, and BBCU. Click a card to flip it.
        </p>
      </div>
      <StudioBioGallery card={DesignedBioCard} />
    </section>
  )
}
