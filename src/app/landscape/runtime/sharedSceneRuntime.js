import gsap from 'gsap'
import MorphSVGPlugin from 'gsap/MorphSVGPlugin'
import { getViewportComposition } from '@/app/layout/viewportComposition'
import {
  SCENE_LAYER_SELECTORS,
  getLayerElements,
  readCurrentLayerState,
  resolveLayerStateForViewport,
  resolveTranslateStateForElement,
  toScale,
  toTranslate,
} from './sharedSceneState'

gsap.registerPlugin(MorphSVGPlugin)

const addTransformTween = ({
  formatter,
  fromValue,
  timeline,
  toValue,
  targetElement,
}) => {
  if (!targetElement) return

  const state = { ...fromValue }

  timeline.to(
    state,
    {
      ...toValue,
      onUpdate: () => {
        targetElement.setAttribute('transform', formatter(state))
      },
    },
    0,
  )
}

const extendPathBase = (pathD, depth) => {
  if (depth == null) return pathD

  const rawPath = MorphSVGPlugin.stringToRawPath(pathD)
  const [outline] = rawPath
  // The last cubic closes the ridge from its right endpoint to its left.
  const closingCurveIndex = outline.length - 6
  const leftX = outline[0]
  const rightX = outline[closingCurveIndex - 2]
  const overscan = (rightX - leftX) / 2

  outline.splice(
    closingCurveIndex,
    4,
    rightX + overscan,
    depth,
    leftX - overscan,
    depth,
  )

  return MorphSVGPlugin.rawPathToString(rawPath)
}

const addPathTween = ({
  currentPathD,
  layerElements,
  nextPathD,
  pathMorphConfig,
  timeline,
}) => {
  if (!layerElements.path || !nextPathD || currentPathD === nextPathD) return

  const { extendStartBaseTo, extendEndBaseTo, ...morphOptions } =
    pathMorphConfig ?? {}

  if (extendStartBaseTo != null || extendEndBaseTo != null) {
    // The tween uses the deeper base and settles on the route's original path.
    morphOptions.precompile = [
      extendPathBase(currentPathD, extendStartBaseTo),
      extendPathBase(nextPathD, extendEndBaseTo),
    ]
  }

  timeline.to(
    layerElements.path,
    {
      morphSVG: {
        shape: nextPathD,
        ...morphOptions,
      },
    },
    0,
  )
}

export const animateSharedSceneTransition = ({
  durationMs,
  pathMorphByLayer,
  rootElement,
  targetState,
  onComplete,
}) => {
  if (!rootElement || !targetState) return null

  const durationSeconds = durationMs / 1000
  const viewport = getViewportComposition()
  const timeline = gsap.timeline({
    defaults: {
      duration: durationSeconds,
      ease: 'none',
    },
    onComplete,
  })

  Object.entries(SCENE_LAYER_SELECTORS).forEach(([layerKey, selectors]) => {
    const layerElements = getLayerElements(rootElement, selectors)
    const nextLayerState = resolveLayerStateForViewport(
      targetState[layerKey],
      viewport,
    )
    const currentLayerState = readCurrentLayerState(
      layerElements,
      nextLayerState,
    )
    const currentContainerState = resolveTranslateStateForElement(
      currentLayerState.container,
      layerElements.container,
    )
    const nextContainerState = resolveTranslateStateForElement(
      nextLayerState.container,
      layerElements.container,
    )

    addTransformTween({
      targetElement: layerElements.container,
      fromValue: currentContainerState,
      toValue: nextContainerState,
      formatter: toTranslate,
      timeline,
    })

    addTransformTween({
      targetElement: layerElements.wrapper,
      fromValue: currentLayerState.wrapper,
      toValue: nextLayerState.wrapper,
      formatter: toScale,
      timeline,
    })

    addPathTween({
      layerElements,
      currentPathD: currentLayerState.pathD,
      nextPathD: nextLayerState.pathD,
      pathMorphConfig: pathMorphByLayer?.[layerKey],
      timeline,
    })
  })

  return timeline
}
