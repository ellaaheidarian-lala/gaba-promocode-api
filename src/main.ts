import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule, configure } from './app';
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configure(app);
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 3000));
}
bootstrap().catch(e => { console.error(e); process.exit(1); });
