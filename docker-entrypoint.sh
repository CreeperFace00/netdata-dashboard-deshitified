#!/bin/sh
set -e

# Normalise NETDATA_URL: drop trailing slashes, so "${NETDATA_URL}/api/" never contains "//".
# A path is allowed (e.g. http://proxy.example/netdata when the agent sits behind another proxy).
NETDATA_URL_GIVEN="${NETDATA_URL}"
NETDATA_URL=$(printf '%s' "${NETDATA_URL}" | sed 's:/*$::')
export NETDATA_URL

case "${NETDATA_URL}" in
  http://?*|https://?*) ;;
  *)
    echo "error: NETDATA_URL must start with http:// or https:// (got '${NETDATA_URL_GIVEN}')" >&2
    exit 1
    ;;
esac

# the value is pasted into the nginx config - refuse anything that could break out of it
case "${NETDATA_URL}" in
  *[[:space:]\;\{\}\"\'\$\\]*)
    echo "error: NETDATA_URL contains characters that are not allowed: '${NETDATA_URL_GIVEN}'" >&2
    exit 1
    ;;
esac

# Substitute only ${NETDATA_URL} so nginx variables like $host are left intact
envsubst '${NETDATA_URL}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf

exec nginx -g 'daemon off;'
