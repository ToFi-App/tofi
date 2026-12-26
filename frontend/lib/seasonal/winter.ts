/** Whether snow falls over the app on this date: December to February, by the phone's own calendar. */
export function isWinter(date: Date): boolean {
  const month = date.getMonth()
  return month === 11 || month <= 1
}
