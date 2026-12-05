import 'reflect-metadata';
import { BadRequestException, Body, Controller, Get, Module, Post } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { estimate, validateScenario } from '@houseworthit/calculations';
import { AccountsController } from './accounts';
import { store } from './storage';
import { ShortlistsController } from './shortlists/controller';
import { shortlistRepository } from './shortlists/repository';

@Controller('v1')
class AppController {
  @Get('health') health() { return { status: 'ok', service: 'houseworthit', storage: store.kind }; }
  @Post('estimate') calculate(@Body() input: unknown) {
    try { return estimate(validateScenario(input)); }
    catch (error) { throw new BadRequestException(error instanceof Error ? error.message : 'Invalid scenario'); }
  }
}
@Module({ controllers: [AppController, AccountsController, ShortlistsController] })
class AppModule {}
async function bootstrap() {
  await store.initialize();
  await shortlistRepository.initialize();
  await shortlistRepository.cleanup();
  const cleanup = setInterval(() => { void shortlistRepository.cleanup().catch(() => console.error('Private shortlist cleanup failed.')); },60000);
  cleanup.unref();
  const app = await NestFactory.create(AppModule);
  app.use((_req: unknown, res: { setHeader(name: string, value: string): void }, next: () => void) => { res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); next(); });
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 4400), process.env.HOST || '127.0.0.1');
}
void bootstrap();
