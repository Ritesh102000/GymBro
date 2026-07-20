import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import {
  CognitoIdentityProviderClient,
  ForgotPasswordCommand,
  GetUserCommand,
  InitiateAuthCommand,
  SignUpCommand,
  AdminSetUserPasswordCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { createHmac } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '@common/config/app-config';
import type { IdentityProviderAdapter, ProviderIdentity } from './identity-provider.adapter';

@Injectable()
export class CognitoIdentityProviderAdapter implements IdentityProviderAdapter {
  private readonly client: CognitoIdentityProviderClient;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {
    this.client = new CognitoIdentityProviderClient({ region: config.COGNITO_REGION });
  }

  async signUp(identifier: string, password: string): Promise<ProviderIdentity> {
    const result = await this.client.send(
      new SignUpCommand({
        ClientId: this.config.COGNITO_CLIENT_ID,
        SecretHash: this.secretHash(identifier),
        Username: identifier,
        Password: password,
        UserAttributes: [{ Name: 'email', Value: identifier }],
      }),
    );
    if (!result.UserSub) throw new Error('Cognito did not return a subject');
    return { subject: result.UserSub, verified: Boolean(result.UserConfirmed) };
  }

  async authenticate(identifier: string, password: string): Promise<ProviderIdentity> {
    const auth = await this.client.send(
      new InitiateAuthCommand({
        ClientId: this.config.COGNITO_CLIENT_ID,
        AuthFlow: 'USER_PASSWORD_AUTH',
        AuthParameters: {
          USERNAME: identifier,
          PASSWORD: password,
          ...(this.secretHash(identifier) ? { SECRET_HASH: this.secretHash(identifier) } : {}),
        },
      }),
    );
    const accessToken = auth.AuthenticationResult?.AccessToken;
    if (!accessToken) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid credentials',
      });
    }
    const user = await this.client.send(new GetUserCommand({ AccessToken: accessToken }));
    const subject = user.UserAttributes?.find((attribute) => attribute.Name === 'sub')?.Value;
    if (!subject)
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid credentials',
      });
    return { subject, verified: true };
  }

  async startRecovery(identifier: string): Promise<void> {
    await this.client.send(
      new ForgotPasswordCommand({
        ClientId: this.config.COGNITO_CLIENT_ID,
        SecretHash: this.secretHash(identifier),
        Username: identifier,
      }),
    );
  }

  async resetPassword(identifier: string, newPassword: string): Promise<void> {
    await this.client.send(
      new AdminSetUserPasswordCommand({
        UserPoolId: this.config.COGNITO_USER_POOL_ID,
        Username: identifier,
        Password: newPassword,
        Permanent: true,
      }),
    );
  }

  private secretHash(identifier: string): string | undefined {
    const secret = this.config.COGNITO_CLIENT_SECRET;
    const clientId = this.config.COGNITO_CLIENT_ID;
    if (!secret || !clientId) return undefined;
    return createHmac('sha256', secret).update(`${identifier}${clientId}`).digest('base64');
  }
}
