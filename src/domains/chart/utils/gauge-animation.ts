// Workarounds for the global animation loop of gaugeJS 1.3.6.
//
// gaugeJS keeps every Gauge ever created in window.AnimationUpdater.elements and steps all of
// them from one requestAnimationFrame loop. Two problems in the published build:
//
// 1. AnimationUpdater.run() never cancels the pending frame: the CoffeeScript source
//    `animId is not null` compiled to `animId === !null` (i.e. `=== true`). Every Gauge.set()
//    therefore starts one more rAF loop, the loops pile up while needles are animating, and
//    each loop redraws every gauge on every frame (erratic needle speed, wasted CPU).
// 2. There is no way to remove a gauge, so gauges that were unmounted (e.g. scrolled out of
//    view) stay in the list forever and are redrawn on every forced update.

interface AnimatedElement {
  update: (force?: boolean) => boolean
}

export interface AnimationUpdater {
  elements: AnimatedElement[]
  animId: number | null
  run: (force?: boolean | number) => void
  netdataPatched?: boolean
}

export const getAnimationUpdater = (): AnimationUpdater | undefined => (
  (window as unknown as { AnimationUpdater?: AnimationUpdater }).AnimationUpdater
)

// Replace AnimationUpdater.run() with a version that keeps at most one frame pending.
// gaugeJS resolves `AnimationUpdater.run` on window at call time, so this applies to its
// internal calls as well.
export const patchAnimationUpdater = (updater = getAnimationUpdater()) => {
  if (!updater || updater.netdataPatched) {
    return
  }

  const run = (force: boolean | number = false) => {
    if (updater.animId !== null) {
      cancelAnimationFrame(updater.animId)
      updater.animId = null
    }

    if (force === false) {
      // a value has changed - step the gauges on the next frame
      updater.animId = requestAnimationFrame(run)
      return
    }

    // force === true (first draw of a gauge) or a rAF timestamp: step every gauge once
    let finished = true
    updater.elements.forEach((element) => {
      if (element.update(force === true)) {
        finished = false
      }
    })
    if (!finished) {
      updater.animId = requestAnimationFrame(run)
    }
  }

  // eslint-disable-next-line no-param-reassign
  updater.run = run
  // eslint-disable-next-line no-param-reassign
  updater.netdataPatched = true
}

// remove an unmounted gauge from the global animation list
export const unregisterGauge = (gauge: unknown, updater = getAnimationUpdater()) => {
  if (!updater) {
    return
  }
  const index = updater.elements.indexOf(gauge as AnimatedElement)
  if (index !== -1) {
    updater.elements.splice(index, 1)
  }
}
