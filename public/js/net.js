// WebSocket client for online 2-player co-op room relay
export class NetClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.ws = null;
    this.connected = false;
    this.roomCode = null;
    this.role = null; // 'host' | 'guest'
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        resolve();
      };

      ws.onerror = () => {
        reject(new Error('Could not connect to game server.'));
      };

      ws.onclose = () => {
        this.connected = false;
        this.ws = null;
        if (this.handlers.onClose) this.handlers.onClose();
      };

      ws.onmessage = (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }
        this._handleMessage(msg);
      };
    });
  }

  _handleMessage(msg) {
    switch (msg.type) {
      case 'room_created':
        this.roomCode = msg.code;
        this.role = 'host';
        this.handlers.onRoomCreated?.(msg.code);
        break;
      case 'room_joined':
        this.roomCode = msg.code;
        this.role = 'guest';
        this.handlers.onRoomJoined?.(msg.code);
        break;
      case 'peer_joined':
        this.handlers.onPeerJoined?.(msg.code);
        break;
      case 'peer_left':
        this.handlers.onPeerLeft?.(msg.role);
        break;
      case 'game_started':
        this.handlers.onGameStarted?.(msg);
        break;
      case 'game_restarted':
        this.handlers.onGameRestarted?.();
        break;
      case 'remote_input':
        this.handlers.onRemoteInput?.(msg.input);
        break;
      case 'state':
        this.handlers.onState?.(msg.state);
        break;
      case 'error':
        this.handlers.onError?.(msg.message);
        break;
      default:
        break;
    }
  }

  send(payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  async createRoom() {
    await this.connect();
    this.send({ type: 'create_room' });
  }

  async joinRoom(code) {
    await this.connect();
    this.send({ type: 'join_room', code });
  }

  leaveRoom() {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send({ type: 'leave_room' });
    }
    this.roomCode = null;
    this.role = null;
  }

  startGame() {
    this.send({ type: 'start_game' });
  }

  restartGame() {
    this.send({ type: 'restart' });
  }

  sendInput(input) {
    this.send({ type: 'input', input });
  }

  sendState(state) {
    this.send({ type: 'state', state });
  }
}
