import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation, useMatch, useNavigate } from 'react-router-dom'
import { Belt } from './components/Belt'
import { beltContrast } from './belt'
import { HomePage } from './pages/HomePage'
import { GradeDetailPage } from './pages/GradeDetailPage'
import { GlossaryPage } from './pages/GlossaryPage'
import { SettingsPage } from './pages/SettingsPage'
import { HintsPage } from './pages/HintsPage'
import { getGrade } from './data/grades'
import { useAppUpdate } from './useAppUpdate'
import { useTheme } from './useTheme'

function AppBar() {
  const location = useLocation()
  const navigate = useNavigate()
  const match = useMatch('/grade/:id')

  const isDetail = !!match

  // Grades opened from the overview sit directly on top of it in the history
  // (prev/next replace the entry), so going back pops instead of pushing a
  // second overview entry — the system back button then never re-enters the
  // grade just left. Deep links have no overview underneath: replace instead.
  const backToOverview = () => {
    if ((location.state as { fromOverview?: boolean } | null)?.fromOverview) navigate(-1)
    else navigate('/', { replace: true })
  }
  const detailGrade = match ? getGrade(match.params.id ?? '') : undefined

  // Belt-tinted merged header on a resolved grade detail page.
  if (detailGrade) {
    const { fg, isLight } = beltContrast(detailGrade.beltColor)
    return (
      <header
        className={`appbar belt-head${isLight ? ' belt-head--light' : ''}`}
        style={{ '--bar-bg': detailGrade.beltColor, color: fg } as CSSProperties}
      >
        <button className="back" onClick={backToOverview} aria-label="Zur Gürtel-Übersicht">
          ‹
        </button>
        <Belt grade={detailGrade} />
        <div className="head-text">
          <div className="head-title">{detailGrade.title}</div>
          <div className="head-sub">
            {detailGrade.belt} · {detailGrade.group}
          </div>
        </div>
      </header>
    )
  }

  let title = 'Shotokan Prüfungsordnung'
  let subtitle = '9. Kyu – 8. Dan'
  if (location.pathname.startsWith('/glossar')) {
    title = 'Glossar'
    subtitle = 'Japanische Begriffe'
  } else if (location.pathname.startsWith('/hinweise')) {
    title = 'Hinweise'
    subtitle = 'Grundsätze & Legende'
  } else if (location.pathname.startsWith('/einstellung')) {
    title = 'Einstellung'
    subtitle = 'Darstellung & App'
  } else if (isDetail) {
    // Detail route but grade id not found.
    title = 'Grad'
    subtitle = ''
  }

  return (
    <header className="appbar">
      {isDetail && (
        <button className="back" onClick={backToOverview} aria-label="Zur Gürtel-Übersicht">
          ‹
        </button>
      )}
      <h1>
        {title} <span className="subtitle">{subtitle}</span>
      </h1>
    </header>
  )
}

function TabBar() {
  return (
    <nav className="tabbar">
      <NavLink to="/" end>
        <span className="ico">🥋</span>
        Gürtel
      </NavLink>
      <NavLink to="/hinweise">
        <span className="ico">📋</span>
        Hinweise
      </NavLink>
      <NavLink to="/glossar">
        <span className="ico">📖</span>
        Glossar
      </NavLink>
      <NavLink to="/einstellung">
        <span className="ico">⚙️</span>
        Einstellung
      </NavLink>
    </nav>
  )
}

export default function App() {
  // Registered at the app root so the service worker installs on every load,
  // not only when the settings page is open.
  const update = useAppUpdate()
  // Also owned by the root, so system-scheme changes are followed on every
  // page, not only while the settings page is mounted.
  const theme = useTheme()
  const { pathname } = useLocation()
  const scrollerRef = useRef<HTMLElement>(null)

  // The scroller persists across routes, so start each new page at the top.
  // It also takes focus: the document itself does not scroll, so keyboard
  // scrolling (Space, PageDown, arrows) only works while focus is inside it.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller) return
    scroller.scrollTop = 0
    scroller.focus({ preventScroll: true })
  }, [pathname])

  // Shell: only <main class="scroller"> scrolls; the app bar and tab bar are
  // siblings outside it and therefore always stay in place (see theme.css).
  return (
    <div className="app">
      <AppBar />
      <main className="scroller" ref={scrollerRef} tabIndex={-1}>
        <div className="content">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/grade/:id" element={<GradeDetailPage />} />
            <Route path="/glossar" element={<GlossaryPage />} />
            <Route path="/hinweise" element={<HintsPage />} />
            <Route
              path="/einstellung"
              element={<SettingsPage update={update} theme={theme} />}
            />
            {/* Old route of the settings page (before Hinweise moved out). */}
            <Route path="/info" element={<Navigate to="/einstellung" replace />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </div>
      </main>
      <TabBar />
    </div>
  )
}
