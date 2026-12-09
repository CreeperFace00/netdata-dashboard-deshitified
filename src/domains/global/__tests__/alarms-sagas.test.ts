import { call, delay } from "redux-saga/effects"
import { alarmsLoop, fetchAllAlarmsSaga, get } from "../alarms-sagas"

const SERVER = "http://localhost:19999"

describe("alarms sagas", () => {
  beforeEach(() => {
    jest.spyOn(console, "warn").mockImplementation(() => {})
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it("keeps polling alarms after a failed request", () => {
    const loop = alarmsLoop(SERVER)

    expect(loop.next().value).toEqual(call(get, "active", SERVER))
    // e.g. 502 from the proxy while the agent restarts
    expect(loop.throw(new Error("Request failed with status code 502")).value)
      .toEqual(delay(10000))
    // and the next iteration polls again
    expect(loop.next().value).toEqual(call(get, "active", SERVER))
    expect(loop.next(undefined).value).toEqual(delay(10000))
  })

  it("reports a failed 'all alarms' fetch to the modal instead of leaving it loading", () => {
    const callback = jest.fn()
    const saga = fetchAllAlarmsSaga({
      type: "fetchAllAlarms",
      payload: { callback, serverDefault: SERVER },
    } as Parameters<typeof fetchAllAlarmsSaga>[0])

    expect(saga.next().value).toEqual(call(get, "all", SERVER))
    expect(saga.throw(new Error("timeout")).done).toBe(true)
    expect(callback).toHaveBeenCalledWith(null)
  })

  it("passes fetched alarms to the modal", () => {
    const callback = jest.fn()
    const saga = fetchAllAlarmsSaga({
      type: "fetchAllAlarms",
      payload: { callback, serverDefault: SERVER },
    } as Parameters<typeof fetchAllAlarmsSaga>[0])

    saga.next()
    const alarms = { alarms: {} }
    expect(saga.next(alarms).done).toBe(true)
    expect(callback).toHaveBeenCalledWith(alarms)
  })

  it("escapes agent-provided alarm strings, which the alarms modal renders as HTML", () => {
    const saga = get("all", SERVER)
    saga.next()
    const result = saga.next({
      data: {
        latest_alarm_log_unique_id: 1,
        alarms: { "x.y": { info: "<img src=x onerror=alert(1)>", value: 5 } },
      },
    })

    expect(result.done).toBe(true)
    expect(result.value).toEqual({
      latest_alarm_log_unique_id: 1,
      alarms: { "x.y": { info: "&lt;img src=x onerror=alert(1)&gt;", value: 5 } },
    })
  })
})
