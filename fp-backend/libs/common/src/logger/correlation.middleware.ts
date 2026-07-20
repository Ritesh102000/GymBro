import { Injectable, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

const REQUEST_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const REQUEST_CONTEXT = Symbol('REQUEST_CONTEXT');

@Injectable()
export class CorrelationMiddleware implements NestMiddleware {
  use(request: Request, response: Response, next: NextFunction): void {
    const supplied = request.header('x-request-id');
    const requestId = supplied && REQUEST_ID.test(supplied) ? supplied : randomUUID();
    Object.assign(request, { requestId });
    response.setHeader('x-request-id', requestId);
    next();
  }
}

export function requestIdOf(request: Request): string {
  const value = (request as Request & { requestId?: string }).requestId;
  return value ?? randomUUID();
}
