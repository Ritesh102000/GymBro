import 'reflect-metadata';
import { bootstrap } from '@common/bootstrap';
import { WorkerAppModule } from './app.module';

process.env.SERVICE_NAME ??= 'fp-worker';
process.env.PORT ??= '3001';

void bootstrap({ module: WorkerAppModule });
