import { AnimationUpdater, patchAnimationUpdater, unregisterGauge } from "./gauge-animation"

const createUpdater = (): AnimationUpdater => ({
  elements: [],
  animId: null,
  run: () => {},
})

// an element that needs `steps` more frames to settle
const createElement = (steps: number) => {
  let remaining = steps
  return {
    update: jest.fn(() => {
      if (remaining > 0) {
        remaining -= 1
        return true
      }
      return false
    }),
  }
}

describe("patchAnimationUpdater", () => {
  let pendingFrames: Map<number, FrameRequestCallback>
  let nextFrameId: number
  const flushFrame = () => {
    const callbacks = Array.from(pendingFrames.values())
    pendingFrames.clear()
    callbacks.forEach((callback) => callback(performance.now()))
  }

  beforeEach(() => {
    pendingFrames = new Map()
    nextFrameId = 1
    jest.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      const id = nextFrameId
      nextFrameId += 1
      pendingFrames.set(id, callback)
      return id
    })
    jest.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      pendingFrames.delete(id)
    })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it("keeps at most one animation frame pending, however often values are set", () => {
    const updater = createUpdater()
    patchAnimationUpdater(updater)

    // Gauge.set() calls run(false) - the unpatched gaugeJS 1.3.6 would queue three loops here
    updater.run(false)
    updater.run(false)
    updater.run(false)

    expect(pendingFrames.size).toBe(1)
  })

  it("steps every element once per frame and stops when all are settled", () => {
    const updater = createUpdater()
    const fast = createElement(1)
    const slow = createElement(3)
    updater.elements.push(fast, slow)
    patchAnimationUpdater(updater)

    updater.run(false)
    flushFrame()
    flushFrame()
    flushFrame()
    // the 4th frame finds nothing left to animate and schedules no further frame
    flushFrame()

    expect(slow.update).toHaveBeenCalledTimes(4)
    expect(pendingFrames.size).toBe(0)
    expect(updater.animId).toBeNull()
  })

  it("forces a redraw on the first draw of a gauge", () => {
    const updater = createUpdater()
    const element = createElement(0)
    updater.elements.push(element)
    patchAnimationUpdater(updater)

    updater.run(true)

    expect(element.update).toHaveBeenCalledWith(true)
  })

  it("patches only once", () => {
    const updater = createUpdater()
    patchAnimationUpdater(updater)
    const patchedRun = updater.run
    patchAnimationUpdater(updater)
    expect(updater.run).toBe(patchedRun)
  })

  it("patches the real gaugeJS global", () => {
    // eslint-disable-next-line global-require
    require("gaugeJS")
    const updater = (window as unknown as { AnimationUpdater: AnimationUpdater }).AnimationUpdater
    patchAnimationUpdater()
    expect(updater.netdataPatched).toBe(true)
    updater.run(false)
    updater.run(false)
    expect(pendingFrames.size).toBe(1)
  })
})

describe("unregisterGauge", () => {
  it("removes a gauge from the global animation list", () => {
    const updater = createUpdater()
    const a = createElement(0)
    const b = createElement(0)
    updater.elements.push(a, b)

    unregisterGauge(a, updater)
    unregisterGauge(a, updater) // unknown gauges are ignored

    expect(updater.elements).toEqual([b])
  })
})
