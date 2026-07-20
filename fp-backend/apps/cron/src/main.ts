import 'reflect-metadata';
import { bootstrap } from '@common/bootstrap';
import { CronAppModule } from './app.module';

process.env.SERVICE_NAME ??= 'fp-cron';
process.env.PORT ??= '3003';

void bootstrap({ module: CronAppModule });
