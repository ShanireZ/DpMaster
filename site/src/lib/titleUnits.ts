/** 標題大約有幾個漢字寬，供 CSS 依欄寬決定字級。 */
export function titleUnits(title: string): number {
  const units = Array.from(title).reduce((sum, character) => {
    if (/\s/u.test(character)) return sum + 0.35
    if (/[A-Za-z0-9]/u.test(character)) return sum + 0.62
    if (/[:/=()]/u.test(character)) return sum + 0.45
    return sum + 1
  }, 0)

  return Number(units.toFixed(2))
}
