export interface DuoPanes {
  /** List and detail side by side. */
  twoPane: boolean
  /** One pane, but a wide one: iPhone Duo open and held upright. */
  roomy: boolean
}

/**
 * How many panes a window has room for. Decided from the window, never from the device: Split View
 * and ordinary iPhones, sideways included, fall out of the same rule. An iPhone on its side is wide
 * enough for two panes but far too short, which is what the height floor is for.
 */
export function duoPanes(width: number, height: number): DuoPanes {
  return {
    twoPane: width >= 700 && height >= 500 && width > height,
    roomy: width >= 600 && height >= width,
  }
}

/**
 * What the detail pane shows: the item asked for while it still exists, else the tab's first. Null
 * with nothing to show at all.
 */
export function shownDetail(asked: string | null, fallback: string | null, exists: (id: string) => boolean): string | null {
  return asked !== null && exists(asked) ? asked : fallback
}
