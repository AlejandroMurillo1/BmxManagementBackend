import { ClassSerializerInterceptor, type INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger, PinoLogger } from 'nestjs-pino';
import { AppConfigService } from '../config/app-config.service';
import { CLOCK, type Clock } from '../shared/domain/clock';
import { GlobalExceptionFilter } from '../shared/presentation/filters/global-exception.filter';
import { TypeOrmExceptionFilter } from '../shared/presentation/filters/typeorm-exception.filter';
import { LoggingInterceptor } from '../shared/presentation/interceptors/logging.interceptor';
import { createValidationPipe } from '../shared/presentation/pipes/validation.pipe.factory';
import { setupSwagger } from './swagger';

export async function configureApp(app: INestApplication): Promise<void> {
  const config = app.get(AppConfigService);
  const clock = app.get<Clock>(CLOCK);
  const pinoLogger = await app.resolve<PinoLogger>(PinoLogger);
  const loggingInterceptor = await app.resolve<LoggingInterceptor>(LoggingInterceptor);

  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: config.corsOrigins,
    credentials: true,
  });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(
    new GlobalExceptionFilter(clock, pinoLogger),
    new TypeOrmExceptionFilter(clock, pinoLogger),
  );
  app.useGlobalInterceptors(
    new ClassSerializerInterceptor(app.get(Reflector)),
    loggingInterceptor,
  );
  app.useLogger(app.get(Logger));

  if (config.swaggerEnabled) {
    setupSwagger(app);
  }

  app.enableShutdownHooks();
}
