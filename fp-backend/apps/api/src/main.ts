import 'reflect-metadata';
import { bootstrap } from '@common/bootstrap';
import { ApiAppModule } from './app.module';

process.env.SERVICE_NAME ??= 'fp-api';
process.env.PORT ??= '3000';

void bootstrap({ module: ApiAppModule, globalPrefix: 'api/v1' });
