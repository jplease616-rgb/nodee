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

// In-memory job store
const jobs = {};
const artifactsDir = path.join(__dirname, 'artifacts');
if (!fs.existsSync(artifactsDir)) fs.mkdirSync(artifactsDir, { recursive: true });

app.get('/', (req, res) => res.send('Mock build server running'));

// Create build: accept multipart form with field 'project' and 'config'
app.post('/api/v1/build/create', upload.single('project'), (req, res) => {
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
    };

    // Simulate an asynchronous build
    setTimeout(() => {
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
    }, 5000);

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

app.listen(port, () => {
  console.log(`Mock build server listening on http://localhost:${port}`);
});
