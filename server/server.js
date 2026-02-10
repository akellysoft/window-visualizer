/**
 * Window Visualizer Backend Server.
 * Express.js server with REST API for dumpstate/dump parsing
 * and WebSocket support for real-time log streaming.
 */

import express from 'express';
import cors from 'cors';
import { exec, spawn } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';
import os from 'os';
import multer from 'multer';
import { serverConfig } from './config/default.js';
import { parseDumpstate, parseSection } from './parsers/index.js';
import { RecordingManager } from './services/recordingManager.js';
import { setupWebSocket } from './websocket/index.js';

const execAsync = promisify(exec);
const app = express();
const PORT = serverConfig.port;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.text({ limit: '10mb', type: 'text/plain' }));

// Multer configuration for file uploads (temp directory, 300MB limit)
const upload = multer({
  storage: multer.diskStorage({
    destination: os.tmpdir(),
    filename: (req, file, cb) => {
      cb(null, `dumpstate-${Date.now()}-${file.originalname}`);
    },
  }),
  limits: { fileSize: 300 * 1024 * 1024 },
});

// Logging utility
function log(msg) {
  console.log(`[${new Date().toISOString()}] ${msg}`);
}

function error(msg, detail) {
  console.error(`[${new Date().toISOString()}] ${msg}`, detail || '');
}

// Initialize recording manager
const recordingManager = new RecordingManager();

// ========== API Routes ==========

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'window-visualizer-backend' });
});

// List available endpoints
app.get('/api/window-visualizer', (req, res) => {
  res.json({
    endpoints: [
      'POST /api/window-visualizer/parse-dumpstate - Parse full dumpstate text',
      'POST /api/window-visualizer/upload-dumpstate - Upload and parse dumpstate file',
      'POST /api/window-visualizer/parse-section - Parse a specific section',
      'GET  /api/window-visualizer/recording/status - Get recording status',
      'POST /api/window-visualizer/recording/start - Start recording session',
      'POST /api/window-visualizer/recording/stop - Stop recording session',
      'GET  /api/window-visualizer/recording/events/:sessionId - Get session events',
      'GET  /api/window-visualizer/devices - List connected ADB devices',
      'POST /api/window-visualizer/devices/:serial/dump - Capture live dump from device',
    ],
  });
});

/**
 * POST /api/window-visualizer/parse-dumpstate
 * Parse a full dumpstate file text.
 * Body: { text: string }
 * Response: { snapshot, timeline, warnings, errors }
 */
app.post('/api/window-visualizer/parse-dumpstate', (req, res) => {
  try {
    const text = typeof req.body === 'string' ? req.body : req.body.text;

    if (!text) {
      return res.status(400).json({ error: 'text field is required' });
    }

    log(`Parsing dumpstate: ${text.length} characters`);
    const result = parseDumpstate(text);
    log(`Parse complete: ${result.snapshot.layers.length} layers, ${result.snapshot.windows.length} windows, ${result.timeline.length} events, ${result.warnings.length} warnings`);

    res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    error('Dumpstate parse failed:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to parse dumpstate',
      details: err.message,
    });
  }
});

/**
 * POST /api/window-visualizer/upload-dumpstate
 * Upload and parse a dumpstate file via multipart form data.
 * Accepts a single file field named "file".
 * Response: { success, snapshot, timeline, warnings, errors }
 */
app.post('/api/window-visualizer/upload-dumpstate', upload.single('file'), (req, res) => {
  const filePath = req.file?.path;
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }

    log(`Received dumpstate file: ${req.file.originalname} (${(req.file.size / 1024 / 1024).toFixed(1)} MB)`);

    const text = fs.readFileSync(filePath, 'utf-8');
    log(`Parsing dumpstate: ${text.length} characters`);
    const result = parseDumpstate(text);
    log(`Parse complete: ${result.snapshot.layers.length} layers, ${result.snapshot.windows.length} windows, ${result.timeline.length} events, ${result.warnings.length} warnings`);

    res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    error('Dumpstate upload parse failed:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to parse uploaded dumpstate',
      details: err.message,
    });
  } finally {
    // Clean up temp file
    if (filePath) {
      fs.unlink(filePath, () => {});
    }
  }
});

/**
 * POST /api/window-visualizer/parse-section
 * Parse a specific dump section.
 * Body: { text: string, section: 'surfaceflinger' | 'windowmanager' | 'logcat' }
 */
app.post('/api/window-visualizer/parse-section', (req, res) => {
  try {
    const { text, section } = req.body;

    if (!text || !section) {
      return res.status(400).json({ error: 'text and section fields are required' });
    }

    log(`Parsing section '${section}': ${text.length} characters`);
    const result = parseSection(text, section);

    res.json({
      success: true,
      section,
      result,
    });
  } catch (err) {
    error('Section parse failed:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to parse section',
      details: err.message,
    });
  }
});

/**
 * GET /api/window-visualizer/recording/status
 * Get current recording status for all active sessions.
 */
app.get('/api/window-visualizer/recording/status', (req, res) => {
  res.json({
    success: true,
    ...recordingManager.getStatus(),
  });
});

/**
 * POST /api/window-visualizer/recording/start
 * Start a new recording session.
 * Body: { deviceSerial: string, filters?: string[] }
 */
app.post('/api/window-visualizer/recording/start', (req, res) => {
  try {
    const { deviceSerial, filters } = req.body;

    if (!deviceSerial) {
      return res.status(400).json({ error: 'deviceSerial is required' });
    }

    if (!/^[a-zA-Z0-9.:_-]+$/.test(deviceSerial)) {
      return res.status(400).json({ error: 'Invalid device serial format' });
    }

    log(`Starting recording session for device: ${deviceSerial}`);
    const result = recordingManager.startSession(deviceSerial, filters);

    if (!result.success) {
      return res.status(500).json({ success: false, error: result.error });
    }

    log(`Recording session started: ${result.sessionId}`);
    res.json(result);
  } catch (err) {
    error('Failed to start recording:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to start recording',
      details: err.message,
    });
  }
});

/**
 * POST /api/window-visualizer/recording/stop
 * Stop an active recording session.
 * Body: { sessionId: string }
 */
app.post('/api/window-visualizer/recording/stop', (req, res) => {
  try {
    const { sessionId } = req.body;

    if (!sessionId) {
      return res.status(400).json({ error: 'sessionId is required' });
    }

    log(`Stopping recording session: ${sessionId}`);
    const result = recordingManager.stopSession(sessionId);

    if (!result.success) {
      return res.status(404).json({ success: false, error: result.error });
    }

    log(`Recording session stopped: ${sessionId}, ${result.session.events.length} events, ${result.session.snapshots.length} snapshots`);
    res.json(result);
  } catch (err) {
    error('Failed to stop recording:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to stop recording',
      details: err.message,
    });
  }
});

/**
 * GET /api/window-visualizer/recording/events/:sessionId
 * Get events for a recording session.
 * Query: { since?: timestamp, limit?: number }
 */
app.get('/api/window-visualizer/recording/events/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;
    const since = req.query.since ? parseInt(req.query.since, 10) : undefined;
    const limit = req.query.limit ? parseInt(req.query.limit, 10) : 100;

    const result = recordingManager.getEvents(sessionId, since, limit);
    if (!result.success) {
      return res.status(404).json(result);
    }

    res.json(result);
  } catch (err) {
    error('Failed to get events:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to get events',
      details: err.message,
    });
  }
});

/**
 * GET /api/window-visualizer/devices
 * List connected ADB devices.
 */
app.get('/api/window-visualizer/devices', async (req, res) => {
  try {
    const { stdout } = await execAsync('adb devices -l');
    const lines = stdout.trim().split('\n').slice(1); // Skip header
    const devices = [];

    for (const line of lines) {
      const match = line.match(/^(\S+)\s+device\s+(.*)/);
      if (match) {
        const serial = match[1];
        const props = match[2];

        // Extract model and product from props
        const modelMatch = props.match(/model:(\S+)/);
        const productMatch = props.match(/product:(\S+)/);
        const transportMatch = props.match(/transport_id:(\d+)/);

        devices.push({
          serial,
          model: modelMatch ? modelMatch[1] : undefined,
          product: productMatch ? productMatch[1] : undefined,
          transportId: transportMatch ? parseInt(transportMatch[1], 10) : undefined,
        });
      }
    }

    res.json({ success: true, devices });
  } catch (err) {
    error('Failed to list devices:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to list ADB devices',
      details: err.message,
    });
  }
});

/**
 * POST /api/window-visualizer/devices/:serial/dump
 * Capture a live dump from a connected device.
 * Body: { sections?: string[] } (default: ['surfaceflinger', 'window'])
 */
app.post('/api/window-visualizer/devices/:serial/dump', async (req, res) => {
  try {
    const { serial } = req.params;
    const { sections = ['surfaceflinger', 'window'] } = req.body || {};

    log(`Capturing dump from device ${serial}: sections=${sections.join(',')}`);

    const dumpResults = {};

    const spawnAdb = (args) => new Promise((resolve, reject) => {
      const proc = spawn('adb', args);
      let stdout = '';
      let stderr = '';
      proc.stdout.on('data', (d) => { stdout += d.toString(); });
      proc.stderr.on('data', (d) => { stderr += d.toString(); });
      proc.on('close', (code) => {
        if (code === 0) resolve({ stdout });
        else reject(new Error(stderr || `exit code ${code}`));
      });
      proc.on('error', reject);
    });

    const sectionToService = {
      surfaceflinger: 'SurfaceFlinger',
      window: 'window',
    };

    await Promise.all(sections.map(async (section) => {
      const service = sectionToService[section] || section;
      // Validate: only alphanumeric service names
      if (!/^[a-zA-Z0-9_.]+$/.test(service) || !/^[a-zA-Z0-9.:_-]+$/.test(serial)) {
        dumpResults[section] = null;
        error(`Invalid service or serial: ${section}, ${serial}`);
        return;
      }
      try {
        const { stdout } = await spawnAdb(['-s', serial, 'shell', 'dumpsys', service]);
        dumpResults[section] = stdout;
      } catch (err) {
        dumpResults[section] = null;
        error(`Failed to dump ${section}:`, err.message);
      }
    }));

    // Combine and parse
    const combinedText = Object.values(dumpResults).filter(Boolean).join('\n');
    const parsed = parseDumpstate(combinedText);

    log(`Live dump captured: ${parsed.snapshot.layers.length} layers`);
    res.json({
      success: true,
      ...parsed,
    });
  } catch (err) {
    error('Failed to capture dump:', err.message);
    res.status(500).json({
      success: false,
      error: 'Failed to capture dump',
      details: err.message,
    });
  }
});

// ========== Server Start ==========

const server = app.listen(PORT, () => {
  log(`Window Visualizer Backend running on http://localhost:${PORT}`);
  log(`Frontend dev server: http://localhost:5173`);
});

// Initialize WebSocket
setupWebSocket(server, recordingManager);

// Graceful shutdown
process.on('SIGTERM', () => {
  log('SIGTERM received, shutting down gracefully');
  recordingManager.destroy();
  server.close(() => {
    log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  log('SIGINT received, shutting down gracefully');
  recordingManager.destroy();
  server.close(() => {
    log('Server closed');
    process.exit(0);
  });
});
