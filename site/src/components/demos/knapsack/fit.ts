/** 容量變小時，把裝不下的重量一起收到容量以內。 */
export const fit = <T extends { w: number }>(items: readonly T[], cap: number): T[] =>
  items.map((item) => ({ ...item, w: Math.min(item.w, cap) }))
