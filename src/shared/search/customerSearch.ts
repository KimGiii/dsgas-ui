/**
 * 거래처 검색 (04 문서 6.5) — 초성/부분 일치. 순수 함수로 메인/렌더러/테스트가 공유.
 * 1076건 규모라 선형 필터로 충분(메인에서 상위 N건만 반환).
 */

export interface SearchableCustomer {
  id: number
  name: string
  phone: string | null
}

const HANGUL_BASE = 0xac00
const HANGUL_LAST = 0xd7a3
const CHOSEONG_COUNT = 588 // 21(중성) × 28(종성)
const CHOSEONG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
]

/** 완성형 한글 음절은 초성으로, 그 외 문자는 원문 그대로 반환 */
export function extractChoseong(text: string): string {
  let result = ''
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0
    if (code >= HANGUL_BASE && code <= HANGUL_LAST) {
      result += CHOSEONG[Math.floor((code - HANGUL_BASE) / CHOSEONG_COUNT)]
    } else {
      result += char
    }
  }
  return result
}

/** 질의가 한글 초성(자음)으로만 이뤄졌는지 */
function isChoseongQuery(query: string): boolean {
  return [...query].every((char) => CHOSEONG.includes(char))
}

const DEFAULT_LIMIT = 20

/**
 * 거래처 검색.
 * - 빈 질의: 앞에서부터 limit 건.
 * - 초성만 입력: 이름 초성열에 질의가 포함되면 일치.
 * - 그 외: 이름 또는 전화번호 부분 문자열 일치.
 */
export function searchCustomers(
  customers: SearchableCustomer[],
  query: string,
  limit = DEFAULT_LIMIT
): SearchableCustomer[] {
  const trimmed = query.trim()
  if (trimmed.length === 0) return customers.slice(0, limit)

  const useChoseong = isChoseongQuery(trimmed)
  const matched = customers.filter((customer) => {
    if (customer.name.includes(trimmed)) return true
    if (useChoseong && extractChoseong(customer.name).includes(trimmed)) return true
    if (customer.phone !== null && customer.phone.includes(trimmed)) return true
    return false
  })

  return matched.slice(0, limit)
}
