import * as Crypto from 'expo-crypto';
import { api } from './api';

type UploadCapability = {
  media_id: string;
  upload_url: string;
  required_headers: Record<string, string>;
};

export async function uploadProgressPhoto(uri: string, contentType = 'image/jpeg'): Promise<string> {
  const source = await fetch(uri);
  const bytes = new Uint8Array(await source.arrayBuffer());
  const checksum = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes);
  const checksumHex = Array.from(new Uint8Array(checksum), (value) =>
    value.toString(16).padStart(2, '0'),
  ).join('');
  const capability = await api<UploadCapability>('/media/uploads', {
    method: 'POST',
    idempotent: true,
    body: JSON.stringify({
      purpose: 'progress_photo',
      content_type: contentType,
      size_bytes: bytes.byteLength,
      checksum_sha256: checksumHex,
    }),
  });
  const upload = await fetch(capability.upload_url, {
    method: 'PUT',
    headers: capability.required_headers,
    body: bytes,
  });
  if (!upload.ok) throw new Error('Private photo upload failed');
  await api(`/media/uploads/${capability.media_id}/complete`, {
    method: 'POST',
    idempotent: true,
    body: JSON.stringify({ media_id: capability.media_id }),
  });
  return capability.media_id;
}
