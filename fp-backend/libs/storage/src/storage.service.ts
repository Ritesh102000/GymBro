import { Injectable } from '@nestjs/common';
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class StorageService {
  private readonly region = process.env.AWS_REGION ?? 'ap-south-1';
  private readonly endpoint = process.env.S3_ENDPOINT;
  private readonly publicEndpoint = process.env.S3_PUBLIC_ENDPOINT;
  private readonly quarantineBucket = process.env.MEDIA_QUARANTINE_BUCKET ?? 'fp-quarantine';
  private readonly publishedBucket = process.env.MEDIA_PUBLISHED_BUCKET ?? 'fp-published';
  private readonly s3 = new S3Client({
    region: this.region,
    endpoint: this.endpoint,
    forcePathStyle: Boolean(this.endpoint),
    credentials: this.endpoint
      ? {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? 'fp-local-minio',
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? 'local-minio-password-only',
        }
      : undefined,
  });
  private readonly uploadS3 = new S3Client({
    region: this.region,
    endpoint: this.publicEndpoint ?? this.endpoint,
    forcePathStyle: Boolean(this.publicEndpoint ?? this.endpoint),
    credentials: this.endpoint
      ? {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? 'fp-local-minio',
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? 'local-minio-password-only',
        }
      : undefined,
  });
  private readonly sqs = new SQSClient({
    region: this.region,
    endpoint: process.env.SQS_ENDPOINT,
    credentials: process.env.SQS_ENDPOINT
      ? {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? 'fp-local-minio',
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? 'local-minio-password-only',
        }
      : undefined,
  });

  async signedQuarantineUpload(input: {
    key: string;
    contentType: string;
    sizeBytes: number;
    checksumSha256: string;
  }): Promise<{ url: string; expiresInSeconds: number; requiredHeaders: Record<string, string> }> {
    const expiresInSeconds = 600;
    const command = new PutObjectCommand({
      Bucket: this.quarantineBucket,
      Key: input.key,
      ContentType: input.contentType,
      ContentLength: input.sizeBytes,
      Metadata: { 'fp-checksum-sha256': input.checksumSha256 },
    });
    return {
      url: await getSignedUrl(this.uploadS3, command, { expiresIn: expiresInSeconds }),
      expiresInSeconds,
      requiredHeaders: {
        'content-type': input.contentType,
        'x-amz-meta-fp-checksum-sha256': input.checksumSha256,
      },
    };
  }

  async quarantineHead(key: string): Promise<{
    sizeBytes: number;
    contentType: string;
    checksumSha256?: string;
  }> {
    const result = await this.s3.send(
      new HeadObjectCommand({ Bucket: this.quarantineBucket, Key: key }),
    );
    return {
      sizeBytes: result.ContentLength ?? -1,
      contentType: result.ContentType ?? '',
      checksumSha256: result.Metadata?.['fp-checksum-sha256'],
    };
  }

  async enqueueMediaJob(payload: object): Promise<void> {
    const queueUrl = process.env.MEDIA_QUEUE_URL;
    if (!queueUrl) return;
    await this.sqs.send(
      new SendMessageCommand({ QueueUrl: queueUrl, MessageBody: JSON.stringify(payload) }),
    );
  }

  async signedDelivery(key: string): Promise<{ url: string; expiresInSeconds: number }> {
    const expiresInSeconds = 300;
    return {
      url: await getSignedUrl(
        this.s3,
        new GetObjectCommand({ Bucket: this.publishedBucket, Key: key }),
        { expiresIn: expiresInSeconds },
      ),
      expiresInSeconds,
    };
  }
}
