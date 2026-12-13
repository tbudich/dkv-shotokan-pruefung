import { describe, it, expect } from 'vitest'
import { grades, kyuGrades, danGrades, getGrade, getAdjacentGrades } from './grades'

describe('grades data', () => {
  it('has 17 grades partitioned into 9 kyu + 8 dan', () => {
    expect(grades).toHaveLength(17)
    expect(kyuGrades).toHaveLength(9)
    expect(danGrades).toHaveLength(8)
    expect(kyuGrades.length + danGrades.length).toBe(grades.length)
  })

  it('has unique ids and required fields', () => {
    const ids = grades.map((g) => g.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const g of grades) {
      expect(g.id).toBeTruthy()
      expect(g.title).toBeTruthy()
      expect(g.belt).toBeTruthy()
      expect(g.beltColor).toMatch(/^#?[0-9a-fA-F]{6}$/)
      expect(g.group).toBeTruthy()
    }
  })
})

describe('getGrade', () => {
  it('returns a grade for a known id', () => {
    expect(getGrade('9-kyu')?.title).toBe('9. Kyu')
  })
  it('returns undefined for an unknown id', () => {
    expect(getGrade('nope')).toBeUndefined()
  })
})

describe('getAdjacentGrades', () => {
  it('has no prev at the first grade', () => {
    const { prev, next } = getAdjacentGrades('9-kyu')
    expect(prev).toBeUndefined()
    expect(next?.id).toBe('8-kyu')
  })
  it('has no next at the last grade', () => {
    const { prev, next } = getAdjacentGrades('8-dan')
    expect(next).toBeUndefined()
    expect(prev?.id).toBe('7-dan')
  })
  it('returns both neighbors in the middle', () => {
    const { prev, next } = getAdjacentGrades('5-kyu')
    expect(prev?.id).toBe('6-kyu')
    expect(next?.id).toBe('4-kyu')
  })
  it('returns empty for an unknown id', () => {
    expect(getAdjacentGrades('nope')).toEqual({})
  })
})

// Spot checks against the source PDF (pdfs/, pages 15–16) for content that was
// once transcribed wrongly.
describe('Dan content matches the PDF', () => {
  const dirs = (id: string) =>
    Object.fromEntries(getGrade(id)!.kihon.map((k) => [k.no, k.dir]))

  it('1. Dan: Kihon 2, 4 and 6 step backward, the rest forward', () => {
    const d = dirs('1-dan')
    for (let no = 1; no <= 12; no++) {
      expect(d[no], `Kihon ${no}`).toBe([2, 4, 6].includes(no) ? 'zurück' : 'vor')
    }
  })

  it('2. Dan: only Kihon 2 steps backward', () => {
    const d = dirs('2-dan')
    for (let no = 1; no <= 10; no++) {
      expect(d[no], `Kihon ${no}`).toBe(no === 2 ? 'zurück' : 'vor')
    }
  })

  it('1./2. Dan: the Tori/Uke table is the Jiyu-Ippon-Kumite', () => {
    for (const id of ['1-dan', '2-dan']) {
      const k = getGrade(id)!.kumite!
      expect(k.form).toBe('Jiyu-Ippon-Kumite')
      expect(k.extra).toEqual(['Jiyu-Kumite'])
      expect(k.note).not.toMatch(/Die Tabelle beschreibt/)
    }
  })
})

describe('Kihon alternatives', () => {
  it('keeps "oder" alternatives out of the main combination text', () => {
    for (const g of grades) {
      for (const k of g.kihon) {
        // Alternatives inside parentheses refer to a single technique and stay inline.
        const outside = k.text.replace(/\([^()]*\)/g, '')
        expect(outside, `${g.id} #${k.no}`).not.toMatch(/\b(oder|alternativ|wahlweise)\b/)
      }
    }
  })
})
