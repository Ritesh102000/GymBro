import { Global, Module } from '@nestjs/common';
import { InboxService } from '@events/inbox/inbox.service';
import { OutboxService } from '@events/outbox/outbox.service';
import { AuditService } from './audit/audit.service';
import { IdempotencyService } from './idempotency/idempotency.service';

@Global()
@Module({
  providers: [AuditService, IdempotencyService, OutboxService, InboxService],
  exports: [AuditService, IdempotencyService, OutboxService, InboxService],
})
export class CrossCuttingModule {}
