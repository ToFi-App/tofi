import { describe, expect, it } from 'vitest'
import { planAnnouncement, type AnnouncementState } from './announcement'

const fresh: AnnouncementState = { enabled: true, notified: false, seen: false, badged: false, permitted: true }

describe('planAnnouncement', () => {
  it('announces once the flag is on: a notification and the badge', () => {
    expect(planAnnouncement(fresh)).toEqual({ notify: true, badge: 1 })
  })

  it('never sends the notification twice, and leaves a badge it already set', () => {
    expect(planAnnouncement({ ...fresh, notified: true, badged: true })).toEqual({ notify: false, badge: null })
    // Notified, but the badge was cleared some other way (say by iOS): put it back.
    expect(planAnnouncement({ ...fresh, notified: true })).toEqual({ notify: false, badge: 1 })
  })

  it('takes the badge down once the recap has been opened', () => {
    expect(planAnnouncement({ ...fresh, notified: true, badged: true, seen: true })).toEqual({ notify: false, badge: 0 })
    expect(planAnnouncement({ ...fresh, seen: true })).toEqual({ notify: false, badge: null })
  })

  it('takes the badge down when the flag goes off, and does nothing while it is off', () => {
    expect(planAnnouncement({ ...fresh, enabled: false, notified: true, badged: true })).toEqual({ notify: false, badge: 0 })
    expect(planAnnouncement({ ...fresh, enabled: false })).toEqual({ notify: false, badge: null })
  })

  it('does nothing without notification permission', () => {
    expect(planAnnouncement({ ...fresh, permitted: false })).toEqual({ notify: false, badge: null })
  })
})
