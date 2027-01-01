import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { webhookCallback } from 'grammy';
import { resolveRequestUser, isAdminRequest } from './auth.js';

/**
 * Creates the Express application with REST API, Postgres-backed photo storage, and SPA serving.
 */
export function createApp({ db, config, bot = null, enableWebhook = false }) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.use('/api', (req, res, next) => {
    if (!req.path.startsWith('/photos/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
    next();
  });

  if (enableWebhook && bot) {
    app.post('/api/telegram/webhook', webhookCallback(bot, 'express'));
  }

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (file.mimetype && file.mimetype.startsWith('image/')) {
        cb(null, true);
      } else {
        cb(new Error('Only image files (JPG, PNG, WEBP, GIF) are allowed.'));
      }
    }
  });

  const asyncHandler = (fn) => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

  function requireAdmin(req, res, next) {
    const user = resolveRequestUser(req, config);
    if (!isAdminRequest(req, user, config)) {
      return res.status(403).json({ error: 'Admin authorization required.' });
    }
    req.authUser = user;
    next();
  }

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'csa-welcome-hub', dbDriver: db.driver });
  });

  app.get(
    '/api/photos/:id',
    asyncHandler(async (req, res) => {
      const photo = await db.getPhoto(req.params.id);
      if (!photo) {
        return res.status(404).send('Not found');
      }
      res.setHeader('Content-Type', photo.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(photo.buffer);
    })
  );

  app.get(
    '/api/session',
    asyncHandler(async (req, res) => {
      const user = resolveRequestUser(req, config);
      const isAdmin = isAdminRequest(req, user, config);
      const stats = await db.getStats();
      res.json({
        user,
        isAdmin,
        votingOpen: stats.votingOpen,
        nextProjectCode: stats.nextProjectCode,
        miniAppUrl: config.miniAppUrl,
        dbDriver: db.driver
      });
    })
  );

  app.post('/api/admin/verify', (req, res) => {
    const user = resolveRequestUser(req, config);
    const isAdmin = isAdminRequest(req, user, config);
    if (!isAdmin) {
      return res.status(401).json({ isAdmin: false, error: 'Invalid admin credentials.' });
    }
    res.json({ isAdmin: true });
  });

  app.get(
    '/api/projects',
    asyncHandler(async (req, res) => {
      const user = resolveRequestUser(req, config);
      const allProjects = await db.listProjects(user?.id || null);
      const search = String(req.query.search || '').trim().toLowerCase();
      const category = String(req.query.category || '').trim();

      const filtered = allProjects.filter((p) => {
        if (category && category !== 'All' && p.category !== category) {
          return false;
        }
        if (search) {
          const hay = `${p.code} ${p.title} ${p.studentNames} ${p.description}`.toLowerCase();
          return hay.includes(search);
        }
        return true;
      });

      const totalVotes = allProjects.reduce((acc, p) => acc + p.voteCount, 0);
      const voted = allProjects.find((p) => p.userVoted);
      const votingOpen = (await db.getSetting('voting_open', 'true')) === 'true';

      res.json({
        projects: filtered,
        totalProjects: allProjects.length,
        totalVotes,
        votingOpen,
        userVotedProjectId: voted ? voted.id : null
      });
    })
  );

  app.post(
    '/api/projects/:id/vote',
    asyncHandler(async (req, res) => {
      const votingOpen = (await db.getSetting('voting_open', 'true')) === 'true';
      if (!votingOpen) {
        return res.status(400).json({ error: 'Voting is currently closed by the organizers.' });
      }

      const user = resolveRequestUser(req, config);
      if (!user) {
        return res.status(401).json({
          error: 'Open this Mini App inside Telegram to cast a verified student vote.'
        });
      }

      const result = await db.castVote({
        projectId: Number(req.params.id),
        userId: user.id,
        username: user.username,
        name: user.name
      });

      if (!result.ok) {
        if (result.reason === 'ALREADY_VOTED') {
          return res.status(409).json({
            error: 'You have already voted. Each person can vote for only 1 project.'
          });
        }
        return res.status(404).json({ error: 'Project not found.' });
      }

      const projects = await db.listProjects(user.id);
      const totalVotes = projects.reduce((acc, p) => acc + p.voteCount, 0);

      res.json({
        action: result.action,
        userVotedProjectId: result.projectId,
        totalVotes,
        projects
      });
    })
  );

  app.get(
    '/api/admin/overview',
    requireAdmin,
    asyncHandler(async (_req, res) => {
      res.json({
        stats: await db.getStats(),
        inquiries: await db.listInquiries(30)
      });
    })
  );

  app.post(
    '/api/admin/settings',
    requireAdmin,
    asyncHandler(async (req, res) => {
      if (typeof req.body?.votingOpen === 'boolean') {
        await db.setSetting('voting_open', req.body.votingOpen ? 'true' : 'false');
      }
      res.json({ stats: await db.getStats() });
    })
  );

  app.post(
    '/api/admin/projects',
    requireAdmin,
    upload.single('photo'),
    asyncHandler(async (req, res) => {
      const { title, studentNames, description, category } = req.body || {};

      if (!title?.trim() || !studentNames?.trim() || !description?.trim()) {
        return res.status(400).json({
          error: 'Student name(s), project title, and project description are required.'
        });
      }

      if (!req.file) {
        return res.status(400).json({
          error: 'Please upload a project photo.'
        });
      }

      const photoUrl = await db.savePhoto({
        mimeType: req.file.mimetype || 'image/jpeg',
        buffer: req.file.buffer
      });

      const project = await db.createProject({
        title,
        studentNames,
        description,
        category: category || 'Software & AI',
        photoUrl,
        createdBy: req.authUser?.id || 'admin'
      });

      res.status(201).json({
        project,
        nextProjectCode: await db.peekNextCode()
      });
    })
  );

  app.put(
    '/api/admin/projects/:id',
    requireAdmin,
    upload.single('photo'),
    asyncHandler(async (req, res) => {
      const existing = await db.getProjectById(req.params.id);
      if (!existing) {
        return res.status(404).json({ error: 'Project not found.' });
      }

      const { title, studentNames, description, category } = req.body || {};
      let photoUrl = existing.photoUrl;
      if (req.file) {
        photoUrl = await db.savePhoto({
          mimeType: req.file.mimetype || 'image/jpeg',
          buffer: req.file.buffer
        });
        await db.deletePhotoByUrl(existing.photoUrl);
      }

      const updated = await db.updateProject(req.params.id, {
        title,
        studentNames,
        description,
        category,
        photoUrl
      });

      res.json({ project: updated });
    })
  );

  app.delete(
    '/api/admin/projects/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const removed = await db.deleteProject(req.params.id);
      if (!removed) {
        return res.status(404).json({ error: 'Project not found.' });
      }
      res.json({
        deleted: true,
        id: removed.id,
        nextProjectCode: await db.peekNextCode()
      });
    })
  );

  app.use((err, _req, res, _next) => {
    res.status(400).json({ error: err.message || 'Request failed.' });
  });

  if (fs.existsSync(config.distDir)) {
    app.use(express.static(config.distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      res.sendFile(path.join(config.distDir, 'index.html'));
    });
  }

  return app;
}
