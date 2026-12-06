import { Link } from 'react-router-dom'
import { sections, pages, decks, experiments } from '../data/homeSections'
import '../styles/home.css'

// Pitch Decks splits by page type: slide viewers live at /<deck>-slides,
// everything else (the scrolling web decks) counts as a web deck.
const isSlides = (deck) => /-slides$/.test(deck.path)
const DECK_GROUPS = [
  { title: 'Web decks', match: (deck) => !isSlides(deck) },
  { title: 'Slides', match: isSlides },
]

export default function HomePage() {
  return (
    <main className="sandbox-home">
      <div className="container">
        <header className="sandbox-home_header">
          <h1 className="sandbox-home_title">Kato.8 Sandbox</h1>
          <p className="sandbox-home_subtitle">
            Design experiments, component previews, prototypes.
          </p>
        </header>

        <section className="sandbox-home_section">
          <h2 className="sandbox-home_section-title">Browse</h2>
          <ul className="sandbox-home_list">
            {sections.map((section) => (
              <li key={section.path} className="sandbox-home_item">
                <Link to={section.path} className="sandbox-home_item-link">
                  {section.title}
                </Link>
                <p className="sandbox-home_item-desc">{section.description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="sandbox-home_section">
          <h2 className="sandbox-home_section-title">Pages</h2>
          <ul className="sandbox-home_list">
            {pages.map((page) => (
              <li key={page.path} className="sandbox-home_item">
                <Link to={page.path} className="sandbox-home_item-link">
                  {page.title}
                </Link>
                <p className="sandbox-home_item-desc">{page.description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="sandbox-home_section">
          <h2 className="sandbox-home_section-title">Pitch Decks</h2>
          {DECK_GROUPS.map((group) => (
            <div key={group.title} className="sandbox-home_subsection">
              <h3 className="sandbox-home_subsection-title">{group.title}</h3>
              <ul className="sandbox-home_list">
                {decks.filter(group.match).map((deck) => (
                  <li key={deck.path} className="sandbox-home_item">
                    <Link to={deck.path} className="sandbox-home_item-link">
                      {deck.title}
                    </Link>
                    <p className="sandbox-home_item-desc">{deck.description}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="sandbox-home_section">
          <h2 className="sandbox-home_section-title">Experiments</h2>
          <ul className="sandbox-home_list">
            {experiments.map((exp) => (
              <li key={exp.path} className="sandbox-home_item">
                <div className="sandbox-home_item-heading">
                  <Link to={exp.path} className="sandbox-home_item-link">
                    {exp.title}
                  </Link>
                  <span
                    className={`sandbox-home_status sandbox-home_status--${exp.active ? 'active' : 'concluded'}`}
                  >
                    {exp.active ? 'Active' : 'Concluded'}
                  </span>
                </div>
                <p className="sandbox-home_item-desc">{exp.description}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  )
}
