export const IDENTITY_PROVIDER_ADAPTER = Symbol('IDENTITY_PROVIDER_ADAPTER');

export interface ProviderIdentity {
  subject: string;
  verified: boolean;
}

export interface IdentityProviderAdapter {
  signUp(identifier: string, password: string): Promise<ProviderIdentity>;
  authenticate(identifier: string, password: string): Promise<ProviderIdentity>;
  startRecovery(identifier: string): Promise<void>;
  resetPassword(identifier: string, newPassword: string): Promise<void>;
}
