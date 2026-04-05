const express = require('express');
const https = require('https');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const routes = require('./routes');

function createApp(aggregator) {
  const app = express();

  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  const publicDir = path.join(__dirname, 'public');
  const indexPath = path.join(publicDir, 'index.html');
  const indexContent = fs.readFileSync(indexPath, 'utf8');

  app.get('/', (req, res) => {
    res.type('html').send(indexContent);
  });

  app.get('/assets/*', (req, res) => {
    const filePath = path.join(publicDir, req.path);
    if (fs.existsSync(filePath)) {
      const ext = path.extname(filePath);
      const contentTypes = {
        '.js': 'application/javascript',
        '.css': 'text/css',
        '.html': 'text/html',
        '.json': 'application/json',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.svg': 'image/svg+xml'
      };
      res.type(contentTypes[ext] || 'application/octet-stream');
      res.send(fs.readFileSync(filePath));
    } else {
      res.status(404).send('Not Found');
    }
  });

  app.use('/api/v1', routes(aggregator));

  app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({
      success: false,
      error: process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message
    });
  });

  app.use((req, res) => {
    res.status(404).json({ success: false, error: 'Not Found' });
  });

  return app;
}

function createServer(app, port) {
  const keyPath = process.env.SSL_KEY_PATH || path.join(__dirname, '..', 'popcraft.cn_private.key');
  const certPath = process.env.SSL_CERT_PATH || path.join(__dirname, '..', 'popcraft.cn_certificate.pem');

  if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
    const options = {
      key: fs.readFileSync(keyPath),
      cert: fs.readFileSync(certPath)
    };
    return https.createServer(options, app);
  }
  
  return null;
}

module.exports = { createApp, createServer };
