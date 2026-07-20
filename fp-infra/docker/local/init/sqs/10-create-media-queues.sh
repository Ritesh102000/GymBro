#!/bin/sh

set -eu

REGION="${AWS_DEFAULT_REGION:-ap-south-1}"
QUEUE_NAME="${MEDIA_QUEUE_NAME:-fp-media-jobs}"
DLQ_NAME="${MEDIA_DLQ_NAME:-fp-media-jobs-dlq}"
MAX_RECEIVES="${MEDIA_MAX_RECEIVE_COUNT:-3}"

awslocal sqs create-queue \
  --region "$REGION" \
  --queue-name "$DLQ_NAME" \
  --attributes MessageRetentionPeriod=1209600 >/dev/null

DLQ_URL="$(awslocal sqs get-queue-url --region "$REGION" --queue-name "$DLQ_NAME" --query QueueUrl --output text)"
DLQ_ARN="$(awslocal sqs get-queue-attributes --region "$REGION" --queue-url "$DLQ_URL" --attribute-names QueueArn --query 'Attributes.QueueArn' --output text)"
ATTRIBUTES="$(
  DLQ_ARN="$DLQ_ARN" MAX_RECEIVES="$MAX_RECEIVES" python -c '
import json
import os

print(json.dumps({
    "VisibilityTimeout": "120",
    "MessageRetentionPeriod": "345600",
    "ReceiveMessageWaitTimeSeconds": "10",
    "RedrivePolicy": json.dumps({
        "deadLetterTargetArn": os.environ["DLQ_ARN"],
        "maxReceiveCount": os.environ["MAX_RECEIVES"],
    }),
}))
'
)"

awslocal sqs create-queue \
  --region "$REGION" \
  --queue-name "$QUEUE_NAME" >/dev/null
QUEUE_URL="$(awslocal sqs get-queue-url --region "$REGION" --queue-name "$QUEUE_NAME" --query QueueUrl --output text)"
awslocal sqs set-queue-attributes \
  --region "$REGION" \
  --queue-url "$QUEUE_URL" \
  --attributes "$ATTRIBUTES"

printf 'SQS media queue and DLQ are present with maxReceiveCount=%s.\n' "$MAX_RECEIVES"
