import 'reflect-metadata';
import { bootstrap } from '@common/bootstrap';
import { WebsocketAppModule } from './app.module';

process.env.SERVICE_NAME ??= 'fp-websocket';
process.env.PORT ??= '3002';

void bootstrap({ module: WebsocketAppModule });
