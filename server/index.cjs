const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const upload = multer({ dest: path.join(__dirname, 'uploads/') });
const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Optional API key to protect uploads from CI
const BUILD_SERVER_API_KEY = String(process.env.BUILD_SERVER_API_KEY || '');

function checkApiKey(req) {
  // if no key configured, allow
  if (!BUILD_SERVER_API_KEY) return true;
  let header = req.get('authorization') || req.get('x-api-key') || '';
  if (typeof header === 'string' && header.toLowerCase().startsWith('bearer ')) {
    header = header.slice(7);
  }
  return header === BUILD_SERVER_API_KEY;
}

// In-memory job store
const jobs = {};
const artifactsDir = path.join(__dirname, 'artifacts');
if (!fs.existsSync(artifactsDir)) fs.mkdirSync(artifactsDir, { recursive: true });

app.get('/', (req, res) => res.send('Mock build server running'));

// Create build: accept multipart form with field 'project' and 'config'
app.post('/api/v1/build/create', upload.single('project'), (req, res) => {
  // enforce API key if configured
  if (!checkApiKey(req)) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  try {
    const file = req.file;
    const config = req.body.config ? JSON.parse(req.body.config) : {};
    const id = `build-${Date.now()}`;

    jobs[id] = {
      id,
      status: 'building',
      config,
      createdAt: Date.now(),
      apkPath: null,
      buildResult: null,
      clients: [],
      events: [],
    };

    // helper to broadcast SSE events to connected clients and store events
    const sendEvent = (jobId, type, payload) => {
      const job = jobs[jobId];
      if (!job) return;
      const msg = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`;
      job.events.push({ type, payload });
      if (job.clients && job.clients.length) {
        job.clients.forEach((res) => {
          try { res.write(msg); } catch (e) { /* ignore */ }
        });
      }
    };

    // If a real build command is provided, execute it and stream output; otherwise simulate progress.
    if (config.buildCommand) {
      // Security guard: require ALLOW_REMOTE_BUILDS env var to be 'true' to permit executing arbitrary commands.
      const allow = String(process.env.ALLOW_REMOTE_BUILDS || '').toLowerCase() === 'true';
      if (!allow) {
        sendEvent(id, 'log', { message: 'Remote build execution is disabled on this server (ALLOW_REMOTE_BUILDS != true).' });
        jobs[id].status = 'Rejected';
        sendEvent(id, 'completed', { buildResult: null });
        return res.json({ buildId: id, status: 'rejected', reason: 'remote builds disabled' });
      }

      // Optional whitelist: only allow commands that match a whitelist entry (prefix match).
      const whitelistEnv = process.env.BUILD_COMMAND_WHITELIST || '';
      const whitelist = whitelistEnv.split(',').map(s => s.trim()).filter(Boolean);
      if (whitelist.length > 0) {
        const allowed = whitelist.some(w => config.buildCommand.startsWith(w));
        if (!allowed) {
          sendEvent(id, 'log', { message: `Build command rejected by whitelist.` });
          jobs[id].status = 'Rejected';
          sendEvent(id, 'completed', { buildResult: null });
          return res.json({ buildId: id, status: 'rejected', reason: 'command not whitelisted' });
        }
      }
      const { spawn } = require('child_process');
      try {
        // create a working directory for this build
        const workDir = path.join(artifactsDir, id);
        if (!fs.existsSync(workDir)) fs.mkdirSync(workDir, { recursive: true });

        sendEvent(id, 'log', { message: `Executing build command: ${config.buildCommand}` });

        // Use shell to allow command strings; note: this has security implications. Use trusted commands only.
        const child = spawn(config.buildCommand, { shell: true, cwd: workDir });

        child.stdout.on('data', (chunk) => {
          const txt = chunk.toString();
          sendEvent(id, 'log', { message: txt });
        });

        child.stderr.on('data', (chunk) => {
          const txt = chunk.toString();
          sendEvent(id, 'log', { message: txt });
        });

        child.on('close', (code) => {
          sendEvent(id, 'log', { message: `Build process exited with code ${code}` });
          // create an artifact file to represent the APK
          const apkFileName = `${(config.appName || 'app').replace(/\s+/g, '_')}-${config.versionName || '1.0.0'}.apk`;
          const apkPath = path.join(artifactsDir, `${id}.apk`);
          fs.writeFileSync(apkPath, `APK produced by command (${config.buildCommand}) for ${config.appName || 'app'} (exit ${code})`);

          jobs[id].status = code === 0 ? 'Completed' : 'Failed';
          jobs[id].apkPath = apkPath;
          jobs[id].buildResult = {
            id,
            appName: config.appName || 'app',
            version: config.versionName || '1.0.0',
            buildDate: new Date().toLocaleString('ar-EG'),
            archs: Object.keys((config.architectures) || {}).filter(k => config.architectures[k]),
            status: code === 0 ? 'Completed' : 'Failed',
            apkFileName,
            config,
          };

          sendEvent(id, 'completed', { buildResult: jobs[id].buildResult });
          setTimeout(() => { if (jobs[id].clients) jobs[id].clients.forEach(r => r.end()); }, 1000);
        });
      } catch (err) {
        sendEvent(id, 'log', { message: `Failed to start build command: ${err.message || err}` });
        jobs[id].status = 'Failed';
        sendEvent(id, 'completed', { buildResult: null });
      }
    } else {
      // Simulate an asynchronous build with periodic progress/log events
      let progress = 0;
      const interval = setInterval(() => {
        progress += Math.floor(Math.random() * 15) + 5; // random progress increments
        if (progress >= 100) progress = 100;
        sendEvent(id, 'progress', { percent: progress });
        sendEvent(id, 'log', { message: `Progress: ${progress}%` });
        if (progress === 100) {
          clearInterval(interval);
          const apkFileName = `${(config.appName || 'app').replace(/\s+/g, '_')}-${config.versionName || '1.0.0'}.apk`;
          const apkPath = path.join(artifactsDir, `${id}.apk`);
          fs.writeFileSync(apkPath, `Mock APK binary for ${config.appName || 'app'} (version ${config.versionName || '1.0.0'})`);

          jobs[id].status = 'Completed';
          jobs[id].apkPath = apkPath;
          jobs[id].buildResult = {
            id,
            appName: config.appName || 'app',
            version: config.versionName || '1.0.0',
            buildDate: new Date().toLocaleString('ar-EG'),
            archs: Object.keys((config.architectures) || {}).filter(k => config.architectures[k]),
            status: 'Completed',
            apkFileName,
            config,
          };

          sendEvent(id, 'log', { message: 'Build completed' });
          sendEvent(id, 'completed', { buildResult: jobs[id].buildResult });
          // close client connections after brief delay
          setTimeout(() => {
            if (jobs[id].clients) jobs[id].clients.forEach(r => r.end());
          }, 1000);
        }
      }, 1000);
    }

    return res.json({ buildId: id });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'failed to create build' });
  }
});

app.get('/api/v1/build/status/:id', (req, res) => {
  const id = req.params.id;
  const job = jobs[id];
  if (!job) return res.status(404).json({ error: 'not found' });
  return res.json({ status: job.status, build: job.buildResult });
});

app.get('/api/v1/build/download/:id', (req, res) => {
  const id = req.params.id;
  const job = jobs[id];
  if (!job) return res.status(404).json({ error: 'not found' });
  if (job.status !== 'Completed' || !job.apkPath) return res.status(202).json({ status: job.status });

  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', `attachment; filename="${job.buildResult.apkFileName}"`);
  res.sendFile(job.apkPath);
});

// SSE endpoint for build events/logs
app.get('/api/v1/build/events/:id', (req, res) => {
  const id = req.params.id;
  const job = jobs[id];
  if (!job) return res.status(404).json({ error: 'not found' });

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.write('\n');

  job.clients = job.clients || [];
  job.clients.push(res);

  // replay past events
  job.events = job.events || [];
  job.events.forEach(e => {
    try { res.write(`event: ${e.type}\ndata: ${JSON.stringify(e.payload)}\n\n`); } catch (err) { }
  });

  req.on('close', () => {
    job.clients = job.clients.filter(c => c !== res);
  });
});

app.listen(port, () => {
  console.log(`Mock build server listening on http://localhost:${port}`);
});
