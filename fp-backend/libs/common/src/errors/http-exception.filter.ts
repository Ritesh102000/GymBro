import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { requestIdOf } from '../logger/correlation.middleware';

@Catch()
export class SafeHttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : undefined;
    const message = this.messageFrom(exceptionResponse, status);
    const code = this.codeFrom(exceptionResponse, status);

    response.status(status).json({
      error: { code, message, request_id: requestIdOf(request) },
    });
  }

  private messageFrom(value: string | object | undefined, status: number): string {
    if (status >= 500) return 'An internal error occurred';
    if (typeof value === 'string') return value;
    if (value && 'message' in value) {
      const message = value.message;
      return Array.isArray(message) ? message.join('; ') : String(message);
    }
    return 'Request failed';
  }

  private codeFrom(value: string | object | undefined, status: number): string {
    if (value && typeof value === 'object' && 'code' in value && typeof value.code === 'string') {
      return value.code;
    }
    return status >= 500 ? 'INTERNAL_ERROR' : `HTTP_${status}`;
  }
}
