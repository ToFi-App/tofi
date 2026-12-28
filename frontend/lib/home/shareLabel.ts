/** A category's share as it's printed; a real sliver says "<1%" rather than 0%. */
export function shareLabel(share: number): string {
  const percent = share * 100
  return percent > 0 && percent < 1 ? '<1%' : `${Math.round(percent)}%`
}
