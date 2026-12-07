import {
  BLUE_MOUNTAIN_PATH,
  ROOTS_BLUE_MOUNTAIN_BASE_DEPTH,
} from '@/app/landscape/blueMountainPaths'

export const ROOTS_SCENE_STATE = {
  blueMountain: {
    container: { x: 18, y: '-100%' },
    wrapper: { scaleX: 1.22, scaleY: 1.18 },
    pathD: BLUE_MOUNTAIN_PATH,
  },
  goldMountain: {
    container: { x: 2009.636203, y: 48 },
    wrapper: { scaleX: 1.28, scaleY: 1.28 },
    pathD:
      'M1158,364.374c144.44-26.581,288.87-64.466,488.19-8.327C1716,345,1872,364.374,1902.59,391.423c45.54,10.753,76.39-34.507,119.41-35.376c46.39-.936,118,58.953,326,35.376C3098,478,3045.5,1031,3587.5,1004.5h-3165C636.559,689.583,1158,364.374,1158,364.374Z',
  },
  sun: {
    container: { x: 1710, y: -485 },
    wrapper: { scaleX: 1.42, scaleY: 1.42 },
  },
  dkBlueMountain: {
    container: { x: -140.5, y: -356 },
    wrapper: { scaleX: 1.18, scaleY: 1.18 },
  },
  treeMountain: {
    container: { x: -255.680149, y: -556 },
    wrapper: { scaleX: 1.26, scaleY: 1.26 },
  },
  upperField: {
    container: { x: 0, y: 0 },
    wrapper: { scaleX: 1, scaleY: 1 },
  },
  whiteSand: {
    container: { x: -90, y: '100%' },
    wrapper: { scaleX: 1.16, scaleY: 1.16 },
  },
  dirtLayer: {
    container: { x: 1308, y: 23 },
    wrapper: { scaleX: 1, scaleY: 1 },
  },
}

export const rootsSceneSpec = {
  state: ROOTS_SCENE_STATE,
  transitionsTo: {
    'contact-page': {
      blueMountain: { extendStartBaseTo: ROOTS_BLUE_MOUNTAIN_BASE_DEPTH },
    },
  },
}
