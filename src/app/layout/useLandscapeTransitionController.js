import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  SCENE_TRANSITION_DURATION_MS,
  getPageKeyForPath,
  resolveSceneStateForPath,
  resolveSceneTransition,
} from '@/app/landscape/sceneRegistry'
import {
  getRouteContentRevealLeadMs,
  getRoutePathForPath,
} from '@/app/router/routeRegistry'
import {
  applySharedSceneState,
} from '@/app/landscape/runtime/sharedSceneState'
import {
  VIEWPORT_LAYOUT,
  useViewportComposition,
} from '@/app/layout/viewportComposition'

const isMobilePortraitLayout = (layout) =>
  layout === VIEWPORT_LAYOUT.MOBILE_PORTRAIT

const canUseHomeHoverRegions = ({ hover, layout, pointer }) =>
  hover === 'hover' && pointer === 'fine' && !isMobilePortraitLayout(layout)

let sharedSceneRuntimePromise = null

const createAboutExitSnapshot = (pageElement) => {
  if (!(pageElement instanceof HTMLElement)) return null

  const snapshot = pageElement.cloneNode(true)

  if (!(snapshot instanceof HTMLElement)) return null

  const sourceNodes = [pageElement, ...pageElement.querySelectorAll('*')]
  const snapshotNodes = [snapshot, ...snapshot.querySelectorAll('*')]

  sourceNodes.forEach((sourceNode, index) => {
    const snapshotNode = snapshotNodes[index]

    if (!(sourceNode instanceof HTMLElement)) return
    if (!(snapshotNode instanceof HTMLElement)) return

    snapshotNode.scrollLeft = sourceNode.scrollLeft
    snapshotNode.scrollTop = sourceNode.scrollTop
  })

  snapshot.dataset.aboutPhase = 'entered'
  snapshot.dataset.aboutExitOverlay = 'true'
  snapshot.setAttribute('aria-hidden', 'true')
  snapshot.setAttribute('inert', '')
  snapshot.style.animation = 'none'
  snapshot.style.pointerEvents = 'none'

  return snapshot
}

const loadSharedSceneRuntime = () => {
  if (!sharedSceneRuntimePromise) {
    sharedSceneRuntimePromise = import(
      '@/app/landscape/runtime/sharedSceneRuntime'
    ).catch((error) => {
      sharedSceneRuntimePromise = null
      throw error
    })
  }

  return sharedSceneRuntimePromise
}

const useLandscapeTransitionController = (pathname) => {
  const viewportComposition = useViewportComposition()
  const routePath = getRoutePathForPath(pathname)
  const mainRef = useRef(null)
  const hasMountedRef = useRef(false)
  const sceneViewportRef = useRef(viewportComposition)
  const activeSceneTimelineRef = useRef(null)
  const activeTargetPathRef = useRef(null)
  const currentScenePathRef = useRef(routePath)
  const completedScenePathRef = useRef(routePath)
  const locationPathRef = useRef(routePath)
  const homeHoverClearTimeoutRef = useRef(null)
  const routeContentRevealTimeoutRef = useRef(null)
  const aboutExitOverlayTimeoutRef = useRef(null)
  const [homeHoverRegion, setHomeHoverRegion] = useState(null)
  const [pendingNavPath, setPendingNavPath] = useState(null)
  const [activeTransitionPath, setActiveTransitionPath] = useState(null)
  const [revealedContentPath, setRevealedContentPath] = useState(routePath)
  const [earlyRevealedContentPath, setEarlyRevealedContentPath] = useState(null)
  const [aboutExitOverlaySnapshot, setAboutExitOverlaySnapshot] = useState(null)
  const canUseHoverRegions = canUseHomeHoverRegions(viewportComposition)
  const pageKey = getPageKeyForPath(routePath)
  const isHome = routePath === '/'
  const headerContentPath = revealedContentPath
  const scenePathname = pendingNavPath ?? routePath
  const headerNavPath = scenePathname
  const shouldShowHeader = true
  const isRouteContentRevealed =
    revealedContentPath === routePath && activeTransitionPath !== routePath
  const isAboutRouteContentEntering =
    routePath === '/about' && activeTransitionPath === routePath
  const shouldRenderRouteContent =
    isRouteContentRevealed ||
    isAboutRouteContentEntering ||
    earlyRevealedContentPath === routePath
  const isPageLabelRevealed = isRouteContentRevealed && pendingNavPath === null
  const areHomeLayerLinksInteractive =
    isHome && isRouteContentRevealed && canUseHoverRegions

  const setSceneTransitionKey = useCallback((fromPath, toPath) => {
    const mainElement = mainRef.current
    if (!mainElement) return

    const transitionKey = resolveSceneTransition(fromPath, toPath)?.transitionKey

    if (transitionKey) {
      mainElement.setAttribute('data-transition', transitionKey)
      return
    }

    mainElement.removeAttribute('data-transition')
  }, [])

  const finishSceneTransition = useCallback((nextPath) => {
    activeSceneTimelineRef.current = null
    activeTargetPathRef.current = null
    currentScenePathRef.current = nextPath
    completedScenePathRef.current = nextPath
    mainRef.current?.removeAttribute('data-transition')
    mainRef.current?.setAttribute('data-scene-page', getPageKeyForPath(nextPath))

    queueMicrotask(() => {
      setActiveTransitionPath(null)
    })

    if (locationPathRef.current === nextPath) {
      queueMicrotask(() => {
        setRevealedContentPath(nextPath)
        setEarlyRevealedContentPath(null)
      })
    }
  }, [])

  const cancelPendingHomeHoverClear = useCallback(() => {
    if (
      homeHoverClearTimeoutRef.current !== null &&
      typeof window !== 'undefined'
    ) {
      window.clearTimeout(homeHoverClearTimeoutRef.current)
      homeHoverClearTimeoutRef.current = null
    }
  }, [])

  const clearRouteContentRevealTimer = useCallback(() => {
    if (
      routeContentRevealTimeoutRef.current !== null &&
      typeof window !== 'undefined'
    ) {
      window.clearTimeout(routeContentRevealTimeoutRef.current)
      routeContentRevealTimeoutRef.current = null
    }
  }, [])

  const clearAboutExitOverlay = useCallback(() => {
    if (
      aboutExitOverlayTimeoutRef.current !== null &&
      typeof window !== 'undefined'
    ) {
      window.clearTimeout(aboutExitOverlayTimeoutRef.current)
      aboutExitOverlayTimeoutRef.current = null
    }

    setAboutExitOverlaySnapshot(null)
  }, [])

  const startAboutExitOverlay = useCallback(
    (pageElement) => {
      if (typeof window === 'undefined') return false

      const snapshot = createAboutExitSnapshot(pageElement)

      if (!snapshot) return false

      clearAboutExitOverlay()
      setAboutExitOverlaySnapshot(snapshot)
      aboutExitOverlayTimeoutRef.current = window.setTimeout(() => {
        aboutExitOverlayTimeoutRef.current = null
        setAboutExitOverlaySnapshot(null)
      }, SCENE_TRANSITION_DURATION_MS)

      return true
    },
    [clearAboutExitOverlay],
  )

  const scheduleRouteContentLeadReveal = useCallback(
    (nextPath, durationMs) => {
      const revealLeadMs = getRouteContentRevealLeadMs(nextPath)

      if (!revealLeadMs || typeof window === 'undefined') return

      const revealDelayMs = Math.max(durationMs - revealLeadMs, 0)

      clearRouteContentRevealTimer()

      if (revealDelayMs === 0) {
        queueMicrotask(() => {
          if (activeTargetPathRef.current === nextPath) {
            setEarlyRevealedContentPath(nextPath)
          }
        })
        return
      }

      routeContentRevealTimeoutRef.current = window.setTimeout(() => {
        routeContentRevealTimeoutRef.current = null

        if (
          locationPathRef.current === nextPath &&
          activeTargetPathRef.current === nextPath
        ) {
          setEarlyRevealedContentPath(nextPath)
        }
      }, revealDelayMs)
    },
    [clearRouteContentRevealTimer],
  )

  const requestHomeHoverRegion = useCallback(
    (nextRegion) => {
      cancelPendingHomeHoverClear()
      setHomeHoverRegion(nextRegion)
    },
    [cancelPendingHomeHoverClear],
  )

  const clearHomeHoverRegion = useCallback(() => {
    cancelPendingHomeHoverClear()

    if (typeof window === 'undefined') {
      setHomeHoverRegion(null)
      return
    }

    homeHoverClearTimeoutRef.current = window.setTimeout(() => {
      setHomeHoverRegion(null)
      homeHoverClearTimeoutRef.current = null
    }, 40)
  }, [cancelPendingHomeHoverClear])

  const transitionSceneToPath = useCallback(
    (nextPath) => {
      const nextRoutePath = getRoutePathForPath(nextPath)
      const mainElement = mainRef.current
      const nextSceneState = resolveSceneStateForPath(nextRoutePath)
      const fromPath = activeTargetPathRef.current ?? currentScenePathRef.current
      const transitionConfig = resolveSceneTransition(fromPath, nextRoutePath)
      const shouldReduceMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

      if (!mainElement || !nextSceneState) return false

      if (fromPath === nextRoutePath) {
        return true
      }

      cancelPendingHomeHoverClear()
      clearRouteContentRevealTimer()

      queueMicrotask(() => {
        setHomeHoverRegion(null)
        setEarlyRevealedContentPath(null)
        setPendingNavPath(nextRoutePath)
      })

      activeSceneTimelineRef.current?.kill()
      activeTargetPathRef.current = nextRoutePath
      mainElement.setAttribute('data-scene-page', getPageKeyForPath(nextRoutePath))
      setSceneTransitionKey(fromPath, nextRoutePath)

      if (!transitionConfig) {
        applySharedSceneState(mainElement, nextSceneState)
        finishSceneTransition(nextRoutePath)
        return true
      }

      if (shouldReduceMotion) {
        applySharedSceneState(mainElement, transitionConfig.targetState)
        finishSceneTransition(nextRoutePath)
        return true
      }

      queueMicrotask(() => {
        setActiveTransitionPath(nextRoutePath)
      })
      scheduleRouteContentLeadReveal(nextRoutePath, transitionConfig.durationMs)

      const startSharedSceneTransition = () => {
        loadSharedSceneRuntime()
          .then(({ animateSharedSceneTransition }) => {
            if (
              activeTargetPathRef.current !== nextRoutePath ||
              mainRef.current !== mainElement
            ) {
              return
            }

            activeSceneTimelineRef.current = animateSharedSceneTransition({
              rootElement: mainElement,
              targetState: transitionConfig.targetState,
              durationMs: transitionConfig.durationMs,
              pathMorphByLayer: transitionConfig.pathMorphByLayer,
              onComplete: () => {
                finishSceneTransition(nextRoutePath)
              },
            })

            if (!activeSceneTimelineRef.current) {
              finishSceneTransition(nextRoutePath)
            }
          })
          .catch(() => {
            if (
              activeTargetPathRef.current !== nextRoutePath ||
              mainRef.current !== mainElement
            ) {
              return
            }

            applySharedSceneState(mainElement, transitionConfig.targetState)
            finishSceneTransition(nextRoutePath)
          })
      }

      const shouldStartWithDestinationEntry =
        nextRoutePath === '/about' ||
        getRouteContentRevealLeadMs(nextRoutePath) >= transitionConfig.durationMs

      if (shouldStartWithDestinationEntry && typeof window !== 'undefined') {
        window.requestAnimationFrame(startSharedSceneTransition)
      } else {
        startSharedSceneTransition()
      }

      return true
    },
    [
      cancelPendingHomeHoverClear,
      clearRouteContentRevealTimer,
      finishSceneTransition,
      scheduleRouteContentLeadReveal,
      setSceneTransitionKey,
    ],
  )

  useLayoutEffect(() => {
    locationPathRef.current = routePath

    if (pendingNavPath === routePath) {
      queueMicrotask(() => {
        setPendingNavPath(null)
      })
    }
  }, [routePath, pendingNavPath])

  useLayoutEffect(() => {
    const mainElement = mainRef.current
    if (!mainElement) return

    if (!hasMountedRef.current) {
      applySharedSceneState(mainElement, resolveSceneStateForPath(routePath))
      currentScenePathRef.current = routePath
      completedScenePathRef.current = routePath
      hasMountedRef.current = true
      return
    }

    if (completedScenePathRef.current === routePath) {
      queueMicrotask(() => {
        setRevealedContentPath(routePath)
        setEarlyRevealedContentPath(null)
      })
      return
    }

    if (activeTargetPathRef.current === routePath) {
      return
    }

    if (!transitionSceneToPath(routePath)) {
      completedScenePathRef.current = routePath
      queueMicrotask(() => {
        setRevealedContentPath(routePath)
        setEarlyRevealedContentPath(null)
      })
    }
  }, [routePath, transitionSceneToPath])

  useLayoutEffect(() => {
    const previousViewport = sceneViewportRef.current
    const layoutChanged =
      previousViewport.sceneViewportKey !== viewportComposition.sceneViewportKey
    const targetPath =
      activeTargetPathRef.current ?? currentScenePathRef.current ?? routePath
    const contactAspectChanged =
      targetPath === '/contact' &&
      isMobilePortraitLayout(viewportComposition.layout) &&
      previousViewport.ratio !== viewportComposition.ratio

    if (!layoutChanged && activeTargetPathRef.current) return

    sceneViewportRef.current = viewportComposition
    if (!layoutChanged && !contactAspectChanged) return

    const mainElement = mainRef.current
    const sceneState = resolveSceneStateForPath(targetPath)
    if (!mainElement || !sceneState) return

    activeSceneTimelineRef.current?.kill()
    activeSceneTimelineRef.current = null
    applySharedSceneState(mainElement, sceneState)

    if (activeTargetPathRef.current) {
      finishSceneTransition(targetPath)
    }
  }, [activeTransitionPath, finishSceneTransition, routePath, viewportComposition])

  useLayoutEffect(() => clearRouteContentRevealTimer, [clearRouteContentRevealTimer])

  useLayoutEffect(() => clearAboutExitOverlay, [clearAboutExitOverlay])

  return {
    SCENE_TRANSITION_DURATION_MS,
    aboutExitOverlaySnapshot,
    pageKey,
    mainRef,
    headerContentPath,
    headerNavPath,
    isPageLabelRevealed,
    scenePathname,
    shouldShowHeader,
    isRouteContentRevealed,
    shouldRenderRouteContent,
    areHomeLayerLinksInteractive,
    viewportComposition,
    transitionContextValue: useMemo(
      () => ({ startAboutExitOverlay, transitionSceneToPath }),
      [startAboutExitOverlay, transitionSceneToPath],
    ),
    homeHoverContextValue: useMemo(
      () => ({
        clearHomeHoverRegion,
        homeHoverRegion: areHomeLayerLinksInteractive ? homeHoverRegion : null,
        isHome,
        isHomeInteractive: areHomeLayerLinksInteractive,
        setHomeHoverRegion: requestHomeHoverRegion,
      }),
      [
        areHomeLayerLinksInteractive,
        clearHomeHoverRegion,
        homeHoverRegion,
        isHome,
        requestHomeHoverRegion,
      ],
    ),
  }
}

export default useLandscapeTransitionController
