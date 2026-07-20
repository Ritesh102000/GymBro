import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { CommunicationService } from '@communication/communication.service';
import { TokenService } from '@identity/services/token.service';
import type { SendMessageDto } from '@communication/dto/communication.dto';

type AuthenticatedSocket = Socket;

function socketData(socket: AuthenticatedSocket): { userId?: string } {
  const data: unknown = socket.data;
  return data as { userId?: string };
}

@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: (process.env.WEB_ORIGINS ?? 'http://127.0.0.1:3004').split(',') },
  transports: ['websocket'],
})
export class ChatGateway implements OnGatewayConnection {
  @WebSocketServer() server!: Server;
  constructor(
    private readonly tokens: TokenService,
    private readonly communication: CommunicationService,
  ) {}

  async handleConnection(socket: AuthenticatedSocket): Promise<void> {
    const token = String(socket.handshake.auth.token ?? '');
    try {
      const principal = await this.tokens.verifyAccess(token);
      socketData(socket).userId = principal.userId;
    } catch {
      socket.disconnect(true);
    }
  }

  @SubscribeMessage('conversation.join')
  async join(
    @ConnectedSocket() socket: AuthenticatedSocket,
    @MessageBody() body: { conversation_id: string },
  ): Promise<object> {
    const userId = socketData(socket).userId;
    if (!userId || !(await this.communication.isParticipant(userId, body.conversation_id)))
      return { ok: false, code: 'CONVERSATION_FORBIDDEN' };
    await socket.join(`conversation:${body.conversation_id}`);
    return { ok: true };
  }

  @SubscribeMessage('message.send')
  async send(
    @ConnectedSocket() socket: AuthenticatedSocket,
    @MessageBody() body: SendMessageDto & { conversation_id: string },
  ): Promise<object> {
    const userId = socketData(socket).userId;
    if (!userId) return { ok: false, code: 'AUTHENTICATION_REQUIRED' };
    try {
      const message = await this.communication.send(userId, body.conversation_id, body);
      this.server.to(`conversation:${body.conversation_id}`).emit('message.created', message);
      return { ok: true, message };
    } catch (error) {
      return { ok: false, code: error instanceof Error ? error.name : 'MESSAGE_FAILED' };
    }
  }
}
