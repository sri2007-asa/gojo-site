const http = require('http');
const fs = require('fs');
const path = require('path');

const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// Create a simple placeholder generator for character images
function generatePlaceholderSVG(initials, color) {
  const colorMap = {
    geto: '#ff0000',
    nanami: '#0000ff', 
    utahime: '#8b5cf6',
    ieiri: '#10b981',
    mei: '#f59e0b',
    yaga: '#6b7280',
    itadori: '#ec4899',
    megumi: '#8b5cf6',
    nobara: '#ec4899',
    yuta: '#f97316',
    maki: '#10b981',
    panda: '#f472b6',
    inumaki: '#06b6d4'
  };
  
  const key = initials.toLowerCase();
  const finalColor = colorMap[key] || color;
  
  return `<svg width="100" height="100" xmlns="http://www.w3.org/2000/svg">
    <rect width="100" height="100" fill="${finalColor}"/>
    <text x="50" y="50" dominant-baseline="middle" text-anchor="middle" fill="white" font-size="20" font-weight="bold">${initials}</text>
  </svg>`;
}

const server = http.createServer((req, res) => {
  const filePath = path.join(__dirname, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  const ext = path.extname(filePath);
  
  // Serve placeholder images
  if (req.url.startsWith('/placeholder')) {
    const charName = req.url.split('/')[2] || 'gojo';
    const svg = generatePlaceholderSVG(charName, '#00d4ff');
    res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
    res.end(svg);
    return;
  }
  
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(8000, '0.0.0.0', () => {
  console.log('Server running at http://localhost:8000');
});