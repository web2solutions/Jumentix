#!/usr/bin/env bash
set -euo pipefail

host="${JUMENTIX_CI_SERVICE_HOST:-127.0.0.1}"

port_open() {
  nc -z "$host" "$1" >/dev/null 2>&1
}

# RabbitMQ 3.13 was still booting when 30 attempts (60s) expired on the
# integration executor (CircleCI jobs 11547 and 11548). Redis was already
# accepting connections. 90 attempts is 180s.
for attempt in $(seq 1 90); do
  if port_open 6379 && port_open 5672; then
    exit 0
  fi
  sleep 2
done

echo "Timed out waiting for Redis and RabbitMQ on ${host}." >&2
exit 1
