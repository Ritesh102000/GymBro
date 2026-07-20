#!/bin/sh

set -eu

mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"
mc mb --ignore-existing "local/${MINIO_QUARANTINE_BUCKET:-fp-quarantine}"
mc mb --ignore-existing "local/${MINIO_PUBLISHED_BUCKET:-fp-published}"
mc anonymous set none "local/${MINIO_QUARANTINE_BUCKET:-fp-quarantine}"
mc anonymous set none "local/${MINIO_PUBLISHED_BUCKET:-fp-published}"
mc version enable "local/${MINIO_QUARANTINE_BUCKET:-fp-quarantine}"
mc version enable "local/${MINIO_PUBLISHED_BUCKET:-fp-published}"

printf 'MinIO buckets are present, private, and versioned.\n'
