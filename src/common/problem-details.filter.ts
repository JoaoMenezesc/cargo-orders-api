import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  ConcurrentStatusChangeError,
  DomainError,
  InvalidCursorError,
  InvalidStatusTransitionError,
  OrderNotFoundError,
} from '../orders/order.errors';

/** Error body defined by RFC 9457 (Problem Details for HTTP APIs). */
export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  errors?: string[];
}

const DOMAIN_STATUS = new Map<Function, HttpStatus>([
  [OrderNotFoundError, HttpStatus.NOT_FOUND],
  [InvalidCursorError, HttpStatus.BAD_REQUEST],
  [InvalidStatusTransitionError, HttpStatus.CONFLICT],
  [ConcurrentStatusChangeError, HttpStatus.CONFLICT],
]);

/** 404 -> "Not found", 409 -> "Conflict". */
function statusTitle(status: number): string {
  const name = HttpStatus[status] as string | undefined;
  if (!name) return 'Error';
  const words = name.toLowerCase().replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The only place that knows how errors become HTTP responses. Every error,
 * expected or not, leaves the API as application/problem+json, and stack
 * traces stay in the log.
 */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const problem = this.toProblem(exception, request.originalUrl);
    if (problem.status >= 500) {
      this.logger.error(
        `${request.method} ${request.originalUrl}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response
      .status(problem.status)
      .type('application/problem+json')
      .json(problem);
  }

  private toProblem(exception: unknown, instance: string): ProblemDetails {
    if (exception instanceof DomainError) {
      const status =
        DOMAIN_STATUS.get(exception.constructor) ??
        HttpStatus.UNPROCESSABLE_ENTITY;
      return {
        type: `/problems/${exception.type}`,
        title: exception.title,
        status,
        detail: exception.message,
        instance,
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      // The validation pipe answers with { message: string[] }, one per issue.
      const messages =
        typeof body === 'object' && body !== null && 'message' in body
          ? body.message
          : undefined;
      const errors = Array.isArray(messages) ? messages.map(String) : undefined;
      return {
        type: 'about:blank',
        title: statusTitle(status),
        status,
        detail: errors ? 'The request has invalid fields.' : exception.message,
        instance,
        ...(errors && { errors }),
      };
    }

    return {
      type: 'about:blank',
      title: statusTitle(HttpStatus.INTERNAL_SERVER_ERROR),
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      detail: 'Something went wrong on our side.',
      instance,
    };
  }
}
