/**
 * A Date that started at `start` when it was made, and runs from there. Only "now" is moved: a date
 * built from parts, and everything else about Date, is untouched.
 */
export function shiftedDate(RealDate: DateConstructor, start: Date): DateConstructor {
  const offset = start.getTime() - RealDate.now()
  const now = () => RealDate.now() + offset
  return new Proxy(RealDate, {
    construct: (target, args) => (args.length === 0 ? new target(now()) : Reflect.construct(target, args)),
    get: (target, key) => (key === 'now' ? now : Reflect.get(target, key)),
  })
}
