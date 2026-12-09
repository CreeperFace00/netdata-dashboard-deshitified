import { escapeHtml, isSafeLinkUrl, sanitizeDeep } from "./xss"

describe("escapeHtml", () => {
  it("escapes the characters that can break out of HTML text or attributes", () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')">`))
      .toBe("&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;")
  })

  it("leaves ampersands (e.g. in URLs) and plain text untouched", () => {
    expect(escapeHtml("http://host:19999/?a=1&b=2")).toBe("http://host:19999/?a=1&b=2")
    expect(escapeHtml("/mnt/data")).toBe("/mnt/data")
  })
})

describe("sanitizeDeep", () => {
  it("escapes strings in nested objects and arrays and keeps other values", () => {
    const input = {
      status: true,
      latest_alarm_log_unique_id: 42,
      alarms: {
        "disk_space._.disk_space_usage": {
          family: "<b>/</b>",
          info: "the system's root",
          value: null,
        },
      },
      urls: [["guid", "http://a/", 1, 2, "<script>x</script>"]],
    }
    expect(sanitizeDeep(input)).toEqual({
      status: true,
      latest_alarm_log_unique_id: 42,
      alarms: {
        "disk_space._.disk_space_usage": {
          family: "&lt;b&gt;/&lt;/b&gt;",
          info: "the system&#39;s root",
          value: null,
        },
      },
      urls: [["guid", "http://a/", 1, 2, "&lt;script&gt;x&lt;/script&gt;"]],
    })
  })

  it("drops object members whose key would need escaping", () => {
    expect(sanitizeDeep({ ok: 1, "<bad>": 2 })).toEqual({ ok: 1 })
  })

  it("does not modify its input", () => {
    const input = { name: "<x>" }
    sanitizeDeep(input)
    expect(input.name).toBe("<x>")
  })
})

describe("isSafeLinkUrl", () => {
  it("accepts http(s) and scheme-less (relative / URL-encoded) URLs", () => {
    expect(isSafeLinkUrl("http://host:19999/")).toBe(true)
    expect(isSafeLinkUrl("HTTPS://host/")).toBe(true)
    // the registry returns encoded URLs as well
    expect(isSafeLinkUrl("http%3A%2F%2Flocalhost%3A19999%2F")).toBe(true)
  })

  it("rejects other schemes, including obfuscated ones", () => {
    expect(isSafeLinkUrl("javascript:alert(1)")).toBe(false)
    expect(isSafeLinkUrl(" JavaScript:alert(1)")).toBe(false)
    expect(isSafeLinkUrl("java\tscript:alert(1)")).toBe(false)
    expect(isSafeLinkUrl("data:text/html,<script>")).toBe(false)
    expect(isSafeLinkUrl(undefined)).toBe(false)
  })
})
