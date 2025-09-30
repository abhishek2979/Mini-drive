const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Ensure uploads directory exists
const uploadsDir = 'uploads';
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}-${file.originalname}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept all file types for this demo
    cb(null, true);
  }
});

// In-memory storage for file metadata (use database in production)
let files = [];

// Routes

// Get all files
app.get('/api/files', (req, res) => {
  try {
    const filesWithStats = files.map(file => {
      const filePath = path.join(__dirname, 'uploads', file.filename);
      let stats = null;
      
      try {
        stats = fs.statSync(filePath);
      } catch (err) {
        console.error('File not found:', filePath);
      }
      
      return {
        ...file,
        exists: !!stats,
        size: stats ? stats.size : 0,
        lastModified: stats ? stats.mtime : null
      };
    });
    
    res.json(filesWithStats.filter(file => file.exists));
  } catch (error) {
    res.status(500).json({ error: 'Failed to retrieve files' });
  }
});

// Upload file
app.post('/api/upload', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const fileData = {
      id: uuidv4(),
      originalName: req.file.originalname,
      filename: req.file.filename,
      mimetype: req.file.mimetype,
      size: req.file.size,
      uploadDate: new Date().toISOString(),
      url: `/uploads/${req.file.filename}`
    };

    files.push(fileData);
    res.json({ message: 'File uploaded successfully', file: fileData });
  } catch (error) {
    res.status(500).json({ error: 'Upload failed' });
  }
});

// Download file
app.get('/api/download/:filename', (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(__dirname, 'uploads', filename);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    const file = files.find(f => f.filename === filename);
    const originalName = file ? file.originalName : filename;
    
    res.download(filePath, originalName);
  } catch (error) {
    res.status(500).json({ error: 'Download failed' });
  }
});

// Delete file
app.delete('/api/files/:id', (req, res) => {
  try {
    const { id } = req.params;
    const fileIndex = files.findIndex(f => f.id === id);
    
    if (fileIndex === -1) {
      return res.status(404).json({ error: 'File not found' });
    }

    const file = files[fileIndex];
    const filePath = path.join(__dirname, 'uploads', file.filename);
    
    // Remove file from filesystem
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    
    // Remove from memory
    files.splice(fileIndex, 1);
    
    res.json({ message: 'File deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Delete failed' });
  }
});

// Search files
app.get('/api/search', (req, res) => {
  try {
    const { q } = req.query;
    if (!q) {
      return res.json(files);
    }
    
    const searchResults = files.filter(file =>
      file.originalName.toLowerCase().includes(q.toLowerCase())
    );
    
    res.json(searchResults);
  } catch (error) {
    res.status(500).json({ error: 'Search failed' });
  }
});

// Get file info
app.get('/api/files/:id', (req, res) => {
  try {
    const { id } = req.params;
    const file = files.find(f => f.id === id);
    
    if (!file) {
      return res.status(404).json({ error: 'File not found' });
    }
    
    res.json(file);
  } catch (error) {
    res.status(500).json({ error: 'Failed to get file info' });
  }
});

app.listen(PORT, () => {
  console.log(`Mini Drive server running on port ${PORT}`);
});
