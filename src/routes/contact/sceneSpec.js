import {
  CONTACT_BLUE_MOUNTAIN_PATH,
  ROOTS_BLUE_MOUNTAIN_BASE_DEPTH,
} from '@/app/landscape/blueMountainPaths'
import {
  DESKTOP_VIEWPORT_HEIGHT,
  DESKTOP_VIEWPORT_WIDTH,
} from '@/styles/viewportUnits'

const SUN_RADIUS = 58
const PHONE_SUN_TOP = 95
const PHONE_SUN_MIN_RADIUS = 23 * SUN_RADIUS

const fitPhoneContactSun = ({ ratio }) => {
  const halfWidth = DESKTOP_VIEWPORT_WIDTH / 2
  const depth = DESKTOP_VIEWPORT_WIDTH / ratio - PHONE_SUN_TOP + 4
  // Keep the top arc in place and fit the circle through both bottom corners.
  const radius = Math.max(
    PHONE_SUN_MIN_RADIUS,
    (depth ** 2 + halfWidth ** 2) / (2 * depth),
  )
  const scale = radius / SUN_RADIUS
  const centerY = ((PHONE_SUN_TOP + radius) / DESKTOP_VIEWPORT_HEIGHT) * 100

  return {
    container: { x: '50%', y: `${centerY}%` },
    wrapper: { scaleX: scale, scaleY: scale },
  }
}

export const CONTACT_SCENE_STATE = {
  blueMountain: {
    container: { x: 1144.21, y: 0 },
    wrapper: { scaleX: 1.05, scaleY: 1 },
    pathD: CONTACT_BLUE_MOUNTAIN_PATH,
    viewports: {
      phonePortrait: {
        container: { x: 1144.21, y: '90%' },
        wrapper: { scaleX: 1.3, scaleY: 2 },
      },
    },
  },
  goldMountain: {
    container: { x: 2023.544812, y: '400%' },
    wrapper: { scaleX: 0.8, scaleY: 0.8 },
    pathD:
      'M1158,364.374c144.44-26.581,288.87-64.466,488.19-8.327C1716,345,1872,364.374,1902.59,391.423c45.54,10.753,76.39-34.507,119.41-35.376c46.39-.936,118,58.953,326,35.376C3098,478,3045.5,1031,3587.5,1004.5h-3165C636.559,689.583,1158,364.374,1158,364.374Z',
  },
  sun: {
    container: { x: 1893.827022, y: 512 },
    wrapper: { scaleX: 8.4483, scaleY: 8.4483 },
    viewports: {
      phonePortrait: fitPhoneContactSun,
    },
  },
  dkBlueMountain: {
    container: { x: 3489.129945, y: 1798 },
    wrapper: { scaleX: 0.8, scaleY: 0.8 },
  },
  treeMountain: {
    container: { x: 55.680149, y: '320%' },
    wrapper: { scaleX: 0.8, scaleY: 0.8 },
  },
  upperField: {
    container: { x: 2041.826439, y: '300%' },
    wrapper: { scaleX: 0.8, scaleY: 0.8 },
  },
  whiteSand: {
    container: { x: '100%', y: 1800 },
    wrapper: { scaleX: 1, scaleY: 1 },
  },
  dirtLayer: {
    container: { x: 1181, y: '400%' },
    wrapper: { scaleX: 1, scaleY: 1 },
  },
}

export const contactSceneSpec = {
  state: CONTACT_SCENE_STATE,
  transitionsTo: {
    'roots-page': {
      blueMountain: { extendEndBaseTo: ROOTS_BLUE_MOUNTAIN_BASE_DEPTH },
    },
  },
}
