#!/usr/bin/env sh
set -eu
if [ "$#" -ne 1 ]; then
  echo "Usage: sh fetch-fr-osm.sh OUTPUT.geojson" >&2
  exit 2
fi
curl --fail --location --silent --show-error --get --max-time 90 \
  'https://magosm.magellium.com/geoserver/wfs/' \
  --data-urlencode 'service=WFS' \
  --data-urlencode 'request=GetFeature' \
  --data-urlencode 'version=2.0.0' \
  --data-urlencode 'typeNames=magosm:shops_point' \
  --data-urlencode 'outputFormat=application/json' \
  --data-urlencode 'srsName=EPSG:4326' \
  --data-urlencode "CQL_FILTER=shop='books'" \
  --data-urlencode 'count=10000' \
  --output "$1"
