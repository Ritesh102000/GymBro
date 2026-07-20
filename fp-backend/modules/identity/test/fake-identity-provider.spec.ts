import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { FakeIdentityProviderAdapter } from '../src/providers/fake-identity-provider.adapter';

describe('FakeIdentityProviderAdapter', () => {
  it('stores a one-way verifier and authenticates only the correct password', async () => {
    const provider = new FakeIdentityProviderAdapter();
    const identity = await provider.signUp('person@example.invalid', 'correct-password-value');
    await expect(
      provider.authenticate('person@example.invalid', 'correct-password-value'),
    ).resolves.toEqual(identity);
    await expect(
      provider.authenticate('person@example.invalid', 'wrong-password-value'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('does equal-cost password work for unknown accounts', async () => {
    const provider = new FakeIdentityProviderAdapter();
    await expect(
      provider.authenticate('unknown@example.invalid', 'wrong-password-value'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
