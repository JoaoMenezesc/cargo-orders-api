import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiProblems } from '../common/api-problem.decorator';
import { PrismaService } from '../prisma/prisma.service';

const healthResponse = z.object({
  status: z.literal('ok'),
  database: z.literal('up'),
});

/** Used by the Docker healthcheck and, later, by the load balancer. */
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Check the API and its database' })
  @ApiOkResponse({ standardSchema: healthResponse })
  @ApiProblems({ 503: 'Database is not reachable' })
  async check(): Promise<{ status: 'ok'; database: 'up' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException('Database is not reachable.');
    }
    return { status: 'ok', database: 'up' };
  }
}
