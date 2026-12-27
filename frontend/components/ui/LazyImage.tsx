import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Dimensions, Image, View, type ImageProps, type ViewStyle } from 'react-native'
import { createLazyScope, isNearScreen, type LazyScope } from '@/lib/ui/lazyScope'

const LazyScopeContext = createContext<LazyScope | null>(null)

/** The scope for one scroll view: give it to LazyImageScope, and call it from the scroll view. */
export function useLazyScope(): LazyScope {
  return useState(createLazyScope)[0]
}

/** Makes every LazyImage inside wait until it is near the screen. Wrap a scroll view's contents. */
export function LazyImageScope({ scope, children }: { scope: LazyScope; children: ReactNode }) {
  return <LazyScopeContext.Provider value={scope}>{children}</LazyScopeContext.Provider>
}

/**
 * An Image that isn't fetched or decoded until it is within a screen of being seen, and holds its place
 * until then. Outside a LazyImageScope it is a plain Image: sheets and short lists have nothing to
 * put off. Takes its size from `style`, which must set one.
 */
export function LazyImage(props: ImageProps) {
  const scope = useContext(LazyScopeContext)
  const [isNear, setIsNear] = useState(scope === null)
  const placeholder = useRef<View>(null)

  // Before paint, so an image that is on screen from the start never shows its placeholder.
  useLayoutEffect(() => {
    if (isNear || !scope) return
    const check = () =>
      placeholder.current?.measureInWindow((_x, y, _width, height) => {
        if (isNearScreen(y, height, Dimensions.get('window').height)) setIsNear(true)
      })
    check()
    return scope.add(check)
  }, [scope, isNear])

  if (isNear) return <Image {...props} />
  // collapsable off, or Android drops a view that draws nothing and there is nothing to measure.
  return <View ref={placeholder} collapsable={false} style={props.style as ViewStyle} />
}
