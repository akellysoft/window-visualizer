/**
 * Recording session manager.
 * Manages active recording sessions, ADB logcat processes,
 * periodic snapshot captures, and event distribution.
 */

import { spawn, exec } from 'child_process';
import { promisify } from 'util';
import { parseLogcatLine } from '../parsers/logcatEventParser.js';
import { parseSurfaceFlingerDump } from '../parsers/surfaceFlingerParser.js';
import { parseWindowManagerDump } from '../parsers/windowManagerParser.js';
import { generateId } from '../parsers/shared.js';
import { serverConfig } from '../config/default.js';

const execAsync = promisify(exec);

class RecordingSession {
  constructor(id, serial, filters) {
    this.id = id;
    this.serial = serial;
    this.filters = filters;
    this.logcatProcess = null;
    this.snapshotInterval = null;
    this.events = [];
    this.snapshots = [];
    this.startTime = null;
    this.endTime = null;
    this.status = 'idle';
    this.eventCount = 0;
  }

  toState() {
    return {
      status: this.status,
      deviceSerial: this.serial,
      startTime: this.startTime,
      eventCount: this.eventCount,
      bufferSize: this.events.length + this.snapshots.length,
    };
  }

  toSession() {
    return {
      id: this.id,
      startTime: this.startTime,
      endTime: this.endTime,
      events: this.events,
      snapshots: this.snapshots,
    };
  }
}

export class RecordingManager {
  constructor() {
    /** @type {Map<string, RecordingSession>} */
    this.sessions = new Map();
    /** @type {Map<string, Set<import('ws').WebSocket>>} */
    this.subscribers = new Map();
  }

  /**
   * Start a recording session.
   */
  startSession(serial, filters = []) {
    const sessionId = generateId();
    const session = new RecordingSession(sessionId, serial, filters);
    session.startTime = Date.now();
    session.status = 'recording';

    // Start logcat stream
    const logcatTags = filters.length > 0
      ? filters
      : ['WindowManager:I', 'VRI:I', 'InsetsController:D', 'SurfaceFlinger:I'];

    const args = ['-s', serial, 'logcat', '-v', 'threadtime', ...logcatTags, '*:S'];
    session.logcatProcess = spawn('adb', args);

    let buffer = '';
    session.logcatProcess.stdout.on('data', (data) => {
      buffer += data.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;
        const event = parseLogcatLine(line.trim());
        if (event) {
          session.events.push(event);
          session.eventCount++;
          this._broadcastEvent(sessionId, event);
        }
      }
    });

    session.logcatProcess.stderr.on('data', (data) => {
      const error = data.toString();
      this._broadcastError(sessionId, error);
    });

    session.logcatProcess.on('close', (code) => {
      if (session.status === 'recording') {
        session.status = 'stopped';
        this._broadcastStatus(sessionId, session.toState());
      }
    });

    session.logcatProcess.on('error', (err) => {
      this._broadcastError(sessionId, err.message);
    });

    // Start periodic snapshot capture
    session.snapshotInterval = setInterval(async () => {
      try {
        const snapshot = await this._captureSnapshot(serial);
        if (snapshot) {
          session.snapshots.push(snapshot);
          this._broadcastSnapshot(sessionId, snapshot);
        }
      } catch (err) {
        // Snapshot failures shouldn't kill the session
        this._broadcastError(sessionId, `Snapshot capture failed: ${err.message}`);
      }
    }, serverConfig.snapshotInterval);

    // Capture initial snapshot
    this._captureSnapshot(serial).then(snapshot => {
      if (snapshot) {
        session.snapshots.push(snapshot);
        this._broadcastSnapshot(sessionId, snapshot);
      }
    }).catch(() => {});

    this.sessions.set(sessionId, session);
    return { success: true, sessionId, state: session.toState() };
  }

  /**
   * Stop a recording session.
   */
  stopSession(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return { success: false, error: 'Session not found' };
    }

    session.endTime = Date.now();
    session.status = 'stopped';

    // Kill logcat process
    if (session.logcatProcess) {
      session.logcatProcess.kill('SIGTERM');
      session.logcatProcess = null;
    }

    // Stop snapshot interval
    if (session.snapshotInterval) {
      clearInterval(session.snapshotInterval);
      session.snapshotInterval = null;
    }

    const result = session.toSession();
    this._broadcastStatus(sessionId, session.toState());

    // Clean up session after a delay
    setTimeout(() => {
      this.sessions.delete(sessionId);
      this.subscribers.delete(sessionId);
    }, 60000); // Keep for 1 minute for late clients

    return { success: true, sessionId, session: result };
  }

  /**
   * Get recording status.
   */
  getStatus() {
    const activeSessions = [];
    for (const [id, session] of this.sessions) {
      activeSessions.push({
        sessionId: id,
        ...session.toState(),
      });
    }
    return { sessions: activeSessions };
  }

  /**
   * Get events for a session, with optional filtering.
   */
  getEvents(sessionId, since, limit = 100) {
    const session = this.sessions.get(sessionId);
    if (!session) return { success: false, error: 'Session not found' };

    let events = session.events;
    if (since) {
      events = events.filter(e => e.timestamp > since);
    }
    if (limit) {
      events = events.slice(-limit);
    }

    return { success: true, events };
  }

  /**
   * Subscribe a WebSocket client to a session.
   */
  subscribe(sessionId, ws) {
    if (!this.subscribers.has(sessionId)) {
      this.subscribers.set(sessionId, new Set());
    }
    this.subscribers.get(sessionId).add(ws);
  }

  /**
   * Unsubscribe a WebSocket client.
   */
  unsubscribe(sessionId, ws) {
    const subs = this.subscribers.get(sessionId);
    if (subs) {
      subs.delete(ws);
      if (subs.size === 0) this.subscribers.delete(sessionId);
    }
  }

  /**
   * Unsubscribe from all sessions.
   */
  unsubscribeAll(ws) {
    for (const [, subs] of this.subscribers) {
      subs.delete(ws);
    }
  }

  /**
   * Destroy all sessions and clean up.
   */
  destroy() {
    for (const [id] of this.sessions) {
      this.stopSession(id);
    }
    this.sessions.clear();
    this.subscribers.clear();
  }

  /**
   * Capture a snapshot via ADB dumpsys commands.
   */
  async _captureSnapshot(serial) {
    const runAdb = (args) => new Promise((resolve) => {
      const proc = spawn('adb', ['-s', serial, ...args]);
      let stdout = '';
      proc.stdout.on('data', (d) => { stdout += d.toString(); });
      proc.on('close', () => resolve({ stdout }));
      proc.on('error', () => resolve({ stdout: '' }));
    });

    const [sfResult, wmResult] = await Promise.all([
      runAdb(['shell', 'dumpsys', 'SurfaceFlinger']).catch(() => ({ stdout: '' })),
      runAdb(['shell', 'dumpsys', 'window']).catch(() => ({ stdout: '' })),
    ]);

    if (!sfResult.stdout && !wmResult.stdout) return null;

    const sfParsed = sfResult.stdout ? parseSurfaceFlingerDump(sfResult.stdout) : null;
    const wmParsed = wmResult.stdout ? parseWindowManagerDump(wmResult.stdout) : null;

    return {
      id: generateId(),
      timestamp: Date.now(),
      source: 'logcat',
      display: {
        displayId: sfParsed?.displayInfo?.displayId ?? 0,
        resolution: sfParsed?.displayInfo?.resolution ?? wmParsed?.displayContents?.init ?? { width: 0, height: 0 },
        dpi: sfParsed?.displayInfo?.dpi ?? { x: 0, y: 0 },
        rotation: 0,
        activeMode: sfParsed?.displayInfo?.activeMode ?? null,
        cutout: wmParsed?.insetsState?.displayCutout ?? null,
      },
      layers: sfParsed?.hwcLayers ?? [],
      windows: wmParsed?.animatorState?.windows ?? [],
      insetsState: wmParsed?.insetsState ?? null,
    };
  }

  _broadcast(sessionId, message) {
    const subs = this.subscribers.get(sessionId);
    if (!subs) return;
    const json = JSON.stringify(message);
    for (const ws of subs) {
      if (ws.readyState === 1) { // WebSocket.OPEN
        ws.send(json);
      }
    }
  }

  _broadcastEvent(sessionId, event) {
    this._broadcast(sessionId, { type: 'event', event });
  }

  _broadcastSnapshot(sessionId, snapshot) {
    this._broadcast(sessionId, { type: 'snapshot', snapshot });
  }

  _broadcastStatus(sessionId, state) {
    this._broadcast(sessionId, { type: 'status', state });
  }

  _broadcastError(sessionId, message) {
    this._broadcast(sessionId, { type: 'error', message });
  }
}
