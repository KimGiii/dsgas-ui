import { describe, expect, it } from 'vitest'
import { backupPathSegments, restoreSafetyFileName } from './backup'

describe('backupPathSegments (D-009 백업/YYYY-MM/YYYY-MM-DD.db)', () => {
  it('날짜를 년월 폴더 + 날짜 파일명 세그먼트로 만든다', () => {
    expect(backupPathSegments('2026-07-07')).toEqual(['백업', '2026-07', '2026-07-07.db'])
  })

  it('연말·연초 날짜도 년월 폴더가 정확하다', () => {
    expect(backupPathSegments('2026-12-31')).toEqual(['백업', '2026-12', '2026-12-31.db'])
    expect(backupPathSegments('2027-01-01')).toEqual(['백업', '2027-01', '2027-01-01.db'])
  })

  it('YYYY-MM-DD 형식이 아니면 예외를 던진다', () => {
    expect(() => backupPathSegments('2026/07/07')).toThrow()
    expect(() => backupPathSegments('')).toThrow()
  })
})

describe('restoreSafetyFileName (복원 직전 안전 백업)', () => {
  it('복원전-날짜-시분초.db 형식으로 만든다', () => {
    const at = new Date(2026, 6, 7, 18, 30, 45)
    expect(restoreSafetyFileName(at)).toBe('복원전-2026-07-07-183045.db')
  })

  it('한 자리 시분초를 0으로 채운다', () => {
    const at = new Date(2026, 0, 2, 3, 4, 5)
    expect(restoreSafetyFileName(at)).toBe('복원전-2026-01-02-030405.db')
  })
})
