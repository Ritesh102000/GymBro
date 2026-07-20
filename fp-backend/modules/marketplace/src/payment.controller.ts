import { Body, Controller, Get, Headers, Param, Post } from '@nestjs/common';
import { CurrentPrincipal, Public, RequirePermissions } from '@common/decorators/auth.decorators';
import type { AuthPrincipal } from '@identity/auth.types';
import { CreatePaymentOrderDto, SandboxWebhookDto } from './dto/marketplace.dto';
import { PaymentService } from './payment.service';
import { requiredIdempotencyKey } from './idempotency-header';

@Controller()
export class PaymentController {
  constructor(private readonly payments: PaymentService) {}

  @RequirePermissions('payment:self:write')
  @Post('payments/orders')
  createOrder(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Body() body: CreatePaymentOrderDto,
    @Headers('idempotency-key') key?: string,
  ): Promise<object> {
    return this.payments.createOrder(principal.userId, body, requiredIdempotencyKey(key));
  }

  @RequirePermissions('payment:self:write')
  @Get('payments/orders/:id')
  getOrder(@CurrentPrincipal() principal: AuthPrincipal, @Param('id') id: string): Promise<object> {
    return this.payments.getOrder(principal.userId, principal.roles, id);
  }

  @RequirePermissions('payment:self:write')
  @Post('payments/orders/:id/sandbox-capture')
  sandboxCapture(
    @CurrentPrincipal() principal: AuthPrincipal,
    @Param('id') id: string,
    @Headers('idempotency-key') key?: string,
  ): Promise<object> {
    return this.payments.sandboxCapture(principal.userId, id, requiredIdempotencyKey(key));
  }

  @Public()
  @Post('payments/webhooks/sandbox')
  webhook(
    @Body() body: SandboxWebhookDto,
    @Headers('x-fp-signature') signature?: string,
  ): Promise<object> {
    return this.payments.webhook(body, signature);
  }

  @RequirePermissions('session:self')
  @Post('training-sessions/:id/token')
  token(@CurrentPrincipal() principal: AuthPrincipal, @Param('id') id: string): Promise<object> {
    return this.payments.sessionToken(principal.userId, principal.roles, id);
  }
}
