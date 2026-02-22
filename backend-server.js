// ============================================================================
// EXPRESS BACKEND SERVER - PRODUCTION
// ============================================================================
// צעד 1 הושלם. עכשיו ה-API שמחבר הכל.

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import { supabase, authDB, projectDB, quoteDB, fileDB } from './supabase-db.js';
import { ocrService, transcriptionService } from './google-cloud-apis.js';
import { pdfService, emailService } from './pdf-generator.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// ============================================================================
// MIDDLEWARE
// ============================================================================

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// File upload configuration
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB
});

// Authentication middleware
const authenticateUser = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const { data, error } = await supabase.auth.getUser(token);

  if (error || !data) {
    return res.status(401).json({ error: 'Invalid token' });
  }

  req.user = data.user;
  next();
};

// ============================================================================
// AUTH ENDPOINTS
// ============================================================================

// Register
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, fullName } = req.body;

    if (!email || !password || !fullName) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const result = await authDB.register(email, password, fullName);

    if (result.success) {
      res.status(201).json({ success: true, user: result.user });
    } else {
      res.status(400).json({ success: false, error: result.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Missing email or password' });
    }

    const result = await authDB.login(email, password);

    if (result.success) {
      res.status(200).json({ success: true, user: result.user });
    } else {
      res.status(400).json({ success: false, error: result.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Logout
app.post('/api/auth/logout', authenticateUser, async (req, res) => {
  try {
    const result = await authDB.logout();

    if (result.success) {
      res.status(200).json({ success: true });
    } else {
      res.status(400).json({ success: false, error: result.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// PROJECT ENDPOINTS
// ============================================================================

// Create project
app.post('/api/projects', authenticateUser, async (req, res) => {
  try {
    const projectData = req.body;

    const result = await projectDB.createProject(req.user.id, projectData);

    if (result.success) {
      res.status(201).json({ success: true, project: result.project });
    } else {
      res.status(400).json({ success: false, error: result.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user projects
app.get('/api/projects', authenticateUser, async (req, res) => {
  try {
    const result = await projectDB.getUserProjects(req.user.id);

    if (result.success) {
      res.status(200).json({ success: true, projects: result.projects });
    } else {
      res.status(400).json({ success: false, error: result.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get project detail
app.get('/api/projects/:projectId', authenticateUser, async (req, res) => {
  try {
    const result = await projectDB.getProjectDetail(req.params.projectId);

    if (result.success) {
      res.status(200).json({ success: true, project: result.project });
    } else {
      res.status(400).json({ success: false, error: result.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update project
app.put('/api/projects/:projectId', authenticateUser, async (req, res) => {
  try {
    const result = await projectDB.updateProject(req.params.projectId, req.body);

    if (result.success) {
      res.status(200).json({ success: true, project: result.project });
    } else {
      res.status(400).json({ success: false, error: result.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// FILE UPLOAD & OCR ENDPOINTS
// ============================================================================

// Upload blueprint with OCR
app.post('/api/projects/:projectId/blueprints', authenticateUser, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Run OCR on blueprint
    const ocrResult = await ocrService.analyzeBlueprintReal(req.file.buffer);

    if (!ocrResult.success) {
      return res.status(400).json({ success: false, error: ocrResult.error });
    }

    // Save to database
    const blueprintData = {
      projectId: req.params.projectId,
      fileName: req.file.originalname,
      filePath: `blueprints/${req.params.projectId}/${Date.now()}_${req.file.originalname}`,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      ocrText: ocrResult.text,
      doors: ocrResult.blueprint.doors,
      windows: ocrResult.blueprint.windows,
      electricalPoints: ocrResult.blueprint.electricalPoints,
      waterPoints: ocrResult.blueprint.waterPoints,
      materials: ocrResult.blueprint.materials,
      extractedData: ocrResult.blueprint
    };

    const dbResult = await fileDB.addBlueprint(req.params.projectId, blueprintData);

    if (dbResult.success) {
      res.status(201).json({
        success: true,
        blueprint: dbResult.blueprint,
        extractedData: ocrResult.blueprint
      });
    } else {
      res.status(400).json({ success: false, error: dbResult.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Upload photo with AI analysis
app.post('/api/projects/:projectId/photos', authenticateUser, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Run AI analysis on photo
    const aiResult = await ocrService.detectWorkCompletion(req.file.buffer);

    if (!aiResult.success) {
      return res.status(400).json({ success: false, error: aiResult.error });
    }

    // Save to database
    const photoData = {
      projectId: req.params.projectId,
      fileName: req.file.originalname,
      filePath: `photos/${req.params.projectId}/${Date.now()}_${req.file.originalname}`,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      aiAnalysis: aiResult,
      workDetected: aiResult.workDetected.map(w => w.type)
    };

    const dbResult = await fileDB.addPhoto(req.params.projectId, photoData);

    if (dbResult.success) {
      res.status(201).json({
        success: true,
        photo: dbResult.photo,
        analysis: aiResult
      });
    } else {
      res.status(400).json({ success: false, error: dbResult.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Upload voice recording with transcription
app.post('/api/projects/:projectId/voice', authenticateUser, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Run transcription on voice
    const transcriptionResult = await transcriptionService.transcribeAudioFile(
      req.file.buffer,
      'he-IL' // Hebrew
    );

    if (!transcriptionResult.success) {
      return res.status(400).json({ success: false, error: transcriptionResult.error });
    }

    // Save to database
    const voiceData = {
      projectId: req.params.projectId,
      fileName: req.body.description || req.file.originalname,
      filePath: `voice/${req.params.projectId}/${Date.now()}_${req.file.originalname}`,
      fileSize: req.file.size,
      durationSeconds: req.body.duration || 0,
      mimeType: req.file.mimetype,
      description: req.body.description,
      transcription: transcriptionResult.transcription,
      confidenceScore: transcriptionResult.confidence,
      workDetected: transcriptionResult.workDetected,
      transcribedAt: new Date()
    };

    const dbResult = await fileDB.addVoiceRecording(req.params.projectId, voiceData);

    if (dbResult.success) {
      res.status(201).json({
        success: true,
        voice: dbResult.voice,
        transcription: transcriptionResult.transcription
      });
    } else {
      res.status(400).json({ success: false, error: dbResult.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// QUOTE ENDPOINTS
// ============================================================================

// Create quote
app.post('/api/projects/:projectId/quotes', authenticateUser, async (req, res) => {
  try {
    const quoteData = req.body;

    const result = await quoteDB.createQuote(req.params.projectId, req.user.id, quoteData);

    if (result.success) {
      res.status(201).json({ success: true, quote: result.quote });
    } else {
      res.status(400).json({ success: false, error: result.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get project quotes
app.get('/api/projects/:projectId/quotes', authenticateUser, async (req, res) => {
  try {
    const result = await quoteDB.getProjectQuotes(req.params.projectId);

    if (result.success) {
      res.status(200).json({ success: true, quotes: result.quotes });
    } else {
      res.status(400).json({ success: false, error: result.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generate and send quote PDF
app.post('/api/projects/:projectId/quotes/:quoteId/send', authenticateUser, async (req, res) => {
  try {
    const { clientEmail } = req.body;

    // Generate PDF
    const pdfResult = await pdfService.generateQuotePDF(req.body.quoteData, req.body.projectData);

    if (!pdfResult.success) {
      return res.status(400).json({ success: false, error: pdfResult.error });
    }

    // Send email
    const emailResult = await emailService.sendQuoteEmail(clientEmail, req.body.quoteData, pdfResult.filePath);

    if (emailResult.success) {
      // Update quote status
      await quoteDB.submitQuote(req.params.quoteId, clientEmail);

      res.status(200).json({
        success: true,
        message: 'הצעה נוצרה, העלות וקנורה בהצלחה',
        pdfUrl: pdfResult.filePath
      });
    } else {
      res.status(400).json({ success: false, error: emailResult.error });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// HEALTH CHECK
// ============================================================================

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'Server is running', timestamp: new Date() });
});

// ============================================================================
// ERROR HANDLING
// ============================================================================

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

// ============================================================================
// START SERVER
// ============================================================================

app.listen(PORT, () => {
  console.log(`✅ Hoffman 360 Backend Server running on port ${PORT}`);
  console.log(`📊 Database: Supabase PostgreSQL`);
  console.log(`🔐 Auth: Supabase Auth`);
  console.log(`🤖 OCR: Google Cloud Vision`);
  console.log(`🎤 Speech-to-Text: Google Cloud Speech`);
  console.log(`📄 PDF: PDFKit + Google Cloud Storage`);
  console.log(`📧 Email: Nodemailer`);
  console.log(`🚀 Production mode: READY`);
});

export default app;
