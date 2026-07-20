import type { JsonSchema } from '@gymbro/contracts';

export type ContractEventEnvelope = JsonSchema.EventEnvelope.EventEnvelope;

export interface DomainEvent<TPayload extends Record<string, unknown>> {
  eventId: string;
  eventType: string;
  schemaVersion: number;
  aggregateType: string;
  aggregateId: string;
  aggregateVersion: number;
  occurredAt: Date;
  producer: string;
  correlationId?: string;
  causationId?: string;
  payload: TPayload;
}

const _contractBoundary: ContractEventEnvelope | undefined = undefined;
void _contractBoundary;
