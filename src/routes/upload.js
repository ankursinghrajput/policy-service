const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { Worker } = require('node:worker_threads');
const express = require('express');
const multer = require('multer');
const config = require('../config');
const httpError = require('../lib/httpError');

const ALLOWED = ['.csv', '.xlsx'];
const WORKER = path.join(__dirname, '../workers/importWorker.js');

const extOf = (file) => path.extname(file.originalname).toLowerCase();

const upload = multer({
  storage: multer.diskStorage({
    destination: os.tmpdir(),
    filename: (req, file, cb) => cb(null, `policy-import-${randomUUID()}${extOf(file)}`),
  }),
  limits: { fileSize: config.upload.maxBytes, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED.includes(extOf(file))) return cb(null, true);
    cb(httpError(400, 'Only .xlsx and .csv files are accepted'));
  },
});

// Parsing and the bulk writes happen off the main thread; the request just
// waits for the worker to report back.
function runImport(filePath, ext) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(WORKER, { workerData: { filePath, ext } });
    worker.once('message', ({ summary, error }) => {
      if (error) return reject(httpError(error.status || 500, error.message));
      resolve(summary);
    });
    worker.once('error', reject);
    worker.once('exit', (code) => {
      if (code !== 0) reject(new Error(`Import worker exited with code ${code}`));
    });
  });
}

const router = express.Router();

router.post('/', upload.single('file'), async (req, res) => {
  if (!req.file) throw httpError(400, 'Send the sheet as multipart/form-data in a field named "file"');

  try {
    const summary = await runImport(req.file.path, extOf(req.file));
    res.status(201).json({ file: req.file.originalname, ...summary });
  } finally {
    fs.unlink(req.file.path, () => {});
  }
});

module.exports = router;
