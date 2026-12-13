import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Belt } from '../components/Belt'
import { grades, kyuGrades, danGrades } from '../data/grades'
import { glossary } from '../data/glossary'
import { normalizeSearch } from '../search'
import type { Grade } from '../types'

function gradeHaystack(g: Grade): string {
  const parts: string[] = [g.title, g.belt, g.group]
  g.kihon.forEach((k) => parts.push(k.text, k.alt ?? '', k.stance ?? ''))
  if (g.kata?.list) parts.push(...g.kata.list)
  if (g.kata?.tokui) parts.push(g.kata.tokui)
  if (g.kata?.shitei) parts.push(g.kata.shitei)
  if (g.kumite?.form) parts.push(g.kumite.form)
  if (g.kumite?.extra) parts.push(...g.kumite.extra)
  g.kumite?.rows?.forEach((r) => parts.push(r.tori, r.uke))
  if (g.bunkai) parts.push(g.bunkai)
  return normalizeSearch(parts.join(' '))
}

// Built once: the data is static.
const gradeIndex = grades.map((g) => ({ grade: g, haystack: gradeHaystack(g) }))
const glossaryIndex = glossary.map((e) => ({
  entry: e,
  haystack: normalizeSearch(`${e.term} ${e.meaning}`),
}))

function GradeRow({ g, onOpen }: { g: Grade; onOpen: () => void }) {
  return (
    <Link
      className="grade-card"
      to={`/grade/${g.id}`}
      state={{ fromOverview: true }}
      onClick={onOpen}
    >
      <Belt grade={g} />
      <div className="meta">
        <div className="title">{g.title}</div>
        <div className="belt-name">{g.belt}</div>
      </div>
      <span className="chev">›</span>
    </Link>
  )
}

export function HomePage() {
  const location = useLocation()
  const navigate = useNavigate()
  // Coming back from a grade restores the search that led there (see below).
  const [q, setQ] = useState(() => (location.state as { q?: string } | null)?.q ?? '')
  const query = normalizeSearch(q)

  // Opening a grade first stamps the current search onto this history entry,
  // so returning to the overview (back button / system back) finds it again.
  const rememberSearch = () => {
    const stored = (location.state as { q?: string } | null)?.q ?? ''
    if (q !== stored) navigate(location, { replace: true, state: { q } })
  }

  const matchedGrades = useMemo(() => {
    if (!query) return null
    return gradeIndex.filter((g) => g.haystack.includes(query)).map((g) => g.grade)
  }, [query])

  const matchedTerms = useMemo(() => {
    if (!query) return []
    return glossaryIndex.filter((e) => e.haystack.includes(query)).map((e) => e.entry)
  }, [query])

  return (
    <div>
      <div className="search">
        <span className="glass">🔍</span>
        <input
          type="search"
          inputMode="search"
          placeholder="Suche: Technik, Kata, Grad, Begriff…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {matchedGrades === null ? (
        <>
          <div className="section-label">Kyu-Grade</div>
          <div className="grade-grid">
            {kyuGrades.map((g) => (
              <GradeRow key={g.id} g={g} onOpen={rememberSearch} />
            ))}
          </div>
          <div className="section-label">Dan-Grade</div>
          <div className="grade-grid">
            {danGrades.map((g) => (
              <GradeRow key={g.id} g={g} onOpen={rememberSearch} />
            ))}
          </div>
        </>
      ) : (
        <>
          {matchedGrades.length > 0 && (
            <>
              <div className="section-label">Grade ({matchedGrades.length})</div>
              <div className="grade-grid">
                {matchedGrades.map((g) => (
                  <GradeRow key={g.id} g={g} onOpen={rememberSearch} />
                ))}
              </div>
            </>
          )}
          {matchedTerms.length > 0 && (
            <>
              <div className="section-label">Begriffe ({matchedTerms.length})</div>
              <div className="card">
                <div className="card-body">
                  <div className="gloss-list">
                    {matchedTerms.map((e) => (
                      <div className="gloss-item" key={e.term}>
                        <span className="term">{e.term}</span> ·{' '}
                        <span className="mean">{e.meaning}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
          {matchedGrades.length === 0 && matchedTerms.length === 0 && (
            <p className="empty">Keine Treffer für „{q}“.</p>
          )}
        </>
      )}
    </div>
  )
}
