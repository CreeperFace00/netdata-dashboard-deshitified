// HTML-escaping for data that comes from the agent or the registry and ends up in innerHTML.
// Mirrors NETDATA.xss in dashboard-react.js: only < > " ' are escaped, so "&" in URLs and
// query strings is left untouched.

const UNSAFE_CHARACTERS = /[<>"']/g
const ENTITIES: { [character: string]: string } = {
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}

export const escapeHtml = (value: string): string => (
  value.replace(UNSAFE_CHARACTERS, (character) => ENTITIES[character])
)

// Recursively escape every string in a JSON-like value. Object members whose key would need
// escaping are dropped, like NETDATA.xss.object() does.
export const sanitizeDeep = <T>(value: T): T => {
  if (typeof value === "string") {
    return escapeHtml(value) as unknown as T
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeDeep(item)) as unknown as T
  }
  if (value !== null && typeof value === "object") {
    const object = value as unknown as { [key: string]: unknown }
    return Object.keys(object).reduce((acc, key) => {
      if (escapeHtml(key) === key) {
        acc[key] = sanitizeDeep(object[key])
      }
      return acc
    }, {} as { [key: string]: unknown }) as unknown as T
  }
  return value
}

// Whether a string is safe to use as a link target: an explicit scheme must be http(s), so
// javascript:, data:, etc. are rejected. Scheme-less values (relative or URL-encoded URLs, which
// the registry returns too) are allowed. Browsers ignore whitespace and control characters
// inside a scheme ("java\tscript:"), so those are removed before checking.
export const isSafeLinkUrl = (value: unknown): value is string => {
  if (typeof value !== "string") {
    return false
  }
  // eslint-disable-next-line no-control-regex
  const compact = value.replace(/[\u0000- \u007f]/g, "")
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(compact)
  return !scheme || /^https?$/i.test(scheme[1])
}
