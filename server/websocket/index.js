/**
 * WebSocket server setup.
 * Attaches WebSocket server to the existing HTTP server and handles
 * client connections, subscriptions, and message routing.
 */

import { WebSocketServer } from 'ws';

/**
 * Initialize the WebSocket server.
 * @param {import('http').Server} server - The HTTP server instance
 * @param {import('../services/recordingManager.js').RecordingManager} recordingManager
 */
export function setupWebSocket(server, recordingManager) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    console.log('[WS] Client connected');

    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data.toString());
        handleMessage(ws, message, recordingManager);
      } catch (err) {
        ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
      }
    });

    ws.on('close', () => {
      console.log('[WS] Client disconnected');
      recordingManager.unsubscribeAll(ws);
    });

    ws.on('error', (err) => {
      console.error('[WS] Client error:', err.message);
      recordingManager.unsubscribeAll(ws);
    });

    // Send initial status on connect
    ws.send(JSON.stringify({
      type: 'status',
      state: recordingManager.getStatus(),
    }));
  });

  console.log('[WS] WebSocket server initialized on /ws path');
  return wss;
}

/**
 * Handle incoming WebSocket messages.
 */
function handleMessage(ws, message, recordingManager) {
  switch (message.type) {
    case 'subscribe': {
      const { sessionId } = message;
      if (!sessionId) {
        ws.send(JSON.stringify({ type: 'error', message: 'sessionId required' }));
        return;
      }
      recordingManager.subscribe(sessionId, ws);
      ws.send(JSON.stringify({ type: 'subscribed', sessionId }));
      break;
    }

    case 'unsubscribe': {
      const { sessionId } = message;
      if (sessionId) {
        recordingManager.unsubscribe(sessionId, ws);
        ws.send(JSON.stringify({ type: 'unsubscribed', sessionId }));
      }
      break;
    }

    default:
      ws.send(JSON.stringify({ type: 'error', message: `Unknown message type: ${message.type}` }));
  }
}
