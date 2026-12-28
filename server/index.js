'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

const rooms = new Map();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode() {
  let code = '';
  for (let attempt = 0; attempt < 20; attempt++) {
    code = '';
    const bytes = crypto.randomBytes(4);
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[bytes[i] % CODE_CHARS.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function cleanupRoom(code) {
  const room = rooms.get(code);
  if (!room) return;
  if (!room.host && !room.guest) {
    rooms.delete(code);
  }
}

function detachSocket(ws) {
  const code = ws.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  ws.roomCode = null;
  ws.role = null;
  if (!room) return;

  if (room.host === ws) {
    room.host = null;
    if (room.guest) {
      sendJson(room.guest, { type: 'peer_left', role: 'host' });
      room.guest.roomCode = null;
      room.guest.role = null;
      room.guest = null;
    }
    rooms.delete(code);
  } else if (room.guest === ws) {
    room.guest = null;
    if (room.host) {
      sendJson(room.host, { type: 'peer_left', role: 'guest' });
    }
    cleanupRoom(code);
  }
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }

  if (urlPath === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }

  let filePath = path.join(PUBLIC_DIR, urlPath === '/' ? 'index.html' : urlPath);
  // Prevent directory traversal
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }

  fs.stat(resolved, (err, stats) => {
    if (err || !stats.isFile()) {
      const fallback = path.join(PUBLIC_DIR, 'index.html');
      fs.readFile(fallback, (fbErr, data) => {
        if (fbErr) {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(data);
      });
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType, 'Cache-Control': 'no-cache' });
    fs.createReadStream(resolved).pipe(res);
  });
});

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.roomCode = null;
  ws.role = null;

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    switch (msg.type) {
      case 'create_room': {
        detachSocket(ws);
        const code = generateRoomCode();
        rooms.set(code, { host: ws, guest: null, createdAt: Date.now() });
        ws.roomCode = code;
        ws.role = 'host';
        sendJson(ws, { type: 'room_created', code, role: 'host' });
        break;
      }

      case 'join_room': {
        const code = String(msg.code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!code || !rooms.has(code)) {
          sendJson(ws, { type: 'error', message: `Room "${code || '?'}" not found.` });
          return;
        }
        const room = rooms.get(code);
        if (room.guest && room.guest !== ws) {
          sendJson(ws, { type: 'error', message: 'Room is already full (2/2).' });
          return;
        }
        detachSocket(ws);
        room.guest = ws;
        ws.roomCode = code;
        ws.role = 'guest';
        sendJson(ws, { type: 'room_joined', code, role: 'guest' });
        sendJson(room.host, { type: 'peer_joined', code });
        break;
      }

      case 'leave_room': {
        detachSocket(ws);
        sendJson(ws, { type: 'room_left' });
        break;
      }

      case 'start_game': {
        const room = rooms.get(ws.roomCode);
        if (!room || ws.role !== 'host') return;
        sendJson(room.host, { type: 'game_started', seed: msg.seed || Date.now() });
        sendJson(room.guest, { type: 'game_started', seed: msg.seed || Date.now() });
        break;
      }

      case 'input': {
        const room = rooms.get(ws.roomCode);
        if (!room || ws.role !== 'guest' || !room.host) return;
        sendJson(room.host, { type: 'remote_input', input: msg.input });
        break;
      }

      case 'state': {
        const room = rooms.get(ws.roomCode);
        if (!room || ws.role !== 'host' || !room.guest) return;
        sendJson(room.guest, { type: 'state', state: msg.state });
        break;
      }

      case 'restart': {
        const room = rooms.get(ws.roomCode);
        if (!room || ws.role !== 'host') return;
        sendJson(room.host, { type: 'game_restarted' });
        sendJson(room.guest, { type: 'game_restarted' });
        break;
      }

      case 'ping': {
        sendJson(ws, { type: 'pong', t: msg.t });
        break;
      }

      default:
        break;
    }
  });

  ws.on('close', () => {
    detachSocket(ws);
  });

  ws.on('error', () => {
    detachSocket(ws);
  });
});

// Keep-alive heartbeat to clear dead sockets
const heartbeat = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) {
      detachSocket(ws);
      ws.terminate();
      return;
    }
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

server.on('close', () => clearInterval(heartbeat));

server.listen(PORT, '0.0.0.0', () => {
  console.log(`THE GANGWAR server running at http://localhost:${PORT}`);
});
