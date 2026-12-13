import { infoSections } from '../data/info'

/** General exam-program content: Vorwort, Gruppen, Grundsätze, Legende, Quelle. */
export function HintsPage() {
  return (
    <div className="info">
      {infoSections.map((s) => (
        <section className="card" key={s.id} id={s.id}>
          <h3>{s.title}</h3>
          <div className="card-body">
            {s.body?.map((p, i) => (
              <p className="bodytext" key={i}>
                {p}
              </p>
            ))}
            {s.bullets && (
              <ul>
                {s.bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            )}
            {s.legend?.map(([k, v]) => (
              <div className="kv" key={k}>
                <div className="k">{k}</div>
                {v}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
