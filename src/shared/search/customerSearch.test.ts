import { describe, expect, it } from 'vitest'
import { extractChoseong, searchCustomers, type SearchableCustomer } from './customerSearch'

const customers: SearchableCustomer[] = [
  { id: 1, name: '한빛용접', phone: '042-111-2222' },
  { id: 2, name: '대전조선', phone: '042-333-4444' },
  { id: 3, name: '한국가스', phone: null },
  { id: 4, name: 'ABC상사', phone: '02-555-6666' }
]

describe('extractChoseong — 한글 초성 추출', () => {
  it('완성형 음절에서 초성만 뽑는다', () => {
    expect(extractChoseong('한빛용접')).toBe('ㅎㅂㅇㅈ')
    expect(extractChoseong('대전조선')).toBe('ㄷㅈㅈㅅ')
  })

  it('한글이 아닌 문자는 그대로 둔다', () => {
    expect(extractChoseong('ABC상사')).toBe('ABCㅅㅅ')
  })
})

describe('searchCustomers — 거래처 검색 (초성/부분 일치)', () => {
  it('이름 부분 문자열로 찾는다', () => {
    const result = searchCustomers(customers, '조선')
    expect(result.map((c) => c.id)).toEqual([2])
  })

  it('초성만 입력해도 찾는다', () => {
    const result = searchCustomers(customers, 'ㅎㅂ')
    expect(result.map((c) => c.id)).toEqual([1])
  })

  it('초성 접두 일치로 여러 건을 찾는다', () => {
    const result = searchCustomers(customers, 'ㅎ')
    expect(result.map((c) => c.id)).toEqual([1, 3]) // 한빛용접, 한국가스
  })

  it('전화번호 일부로도 찾는다', () => {
    const result = searchCustomers(customers, '555')
    expect(result.map((c) => c.id)).toEqual([4])
  })

  it('빈 질의는 앞에서부터 limit 건을 돌려준다', () => {
    const result = searchCustomers(customers, '  ', 2)
    expect(result.map((c) => c.id)).toEqual([1, 2])
  })

  it('일치가 없으면 빈 배열', () => {
    expect(searchCustomers(customers, 'zzz')).toEqual([])
  })
})
