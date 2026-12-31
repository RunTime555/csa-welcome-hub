import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import { createNeonDatabase } from './db-neon.js';

/**
 * Local SQLite fallback adapter with the same async interface as Neon Postgres.
 */
export async function createSqliteDatabase(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      student_names TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Software & AI',
      photo_url TEXT NOT NULL,
      created_by TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS project_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mime_type TEXT NOT NULL,
      data_base64 TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      telegram_user_id TEXT NOT NULL UNIQUE,
      telegram_username TEXT DEFAULT '',
      telegram_name TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_telegram_id TEXT NOT NULL,
      student_name TEXT DEFAULT '',
      student_username TEXT DEFAULT '',
      kind TEXT NOT NULL DEFAULT 'question',
      message_text TEXT NOT NULL,
      student_message_id INTEGER,
      group_chat_id TEXT,
      group_message_id INTEGER,
      admin_reply_text TEXT,
      replied_by TEXT,
      replied_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const initSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  initSetting.run('voting_open', 'true');

  const maxCodeRow = db.prepare('SELECT MAX(CAST(code AS INTEGER)) AS max_num FROM projects').get();
  const initialSeq = (maxCodeRow?.max_num || 0) + 1;
  initSetting.run('next_project_seq', String(initialSeq));

  async function getSetting(key, fallback = null) {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
    return row ? row.value : fallback;
  }

  async function setSetting(key, value) {
    db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    ).run(key, String(value));
  }

  async function peekNextCode() {
    const seq = Number(await getSetting('next_project_seq', '1'));
    return String(seq).padStart(3, '0');
  }

  async function savePhoto({ mimeType, buffer }) {
    const res = db
      .prepare('INSERT INTO project_photos (mime_type, data_base64) VALUES (?, ?)')
      .run(mimeType, buffer.toString('base64'));
    return `/api/photos/${res.lastInsertRowid}`;
  }

  async function getPhoto(id) {
    const row = db
      .prepare('SELECT mime_type, data_base64 FROM project_photos WHERE id = ?')
      .get(Number(id));
    if (!row) return null;
    return {
      mimeType: row.mime_type,
      buffer: Buffer.from(row.data_base64, 'base64')
    };
  }

  async function deletePhotoByUrl(photoUrl) {
    const match = String(photoUrl || '').match(/^\/api\/photos\/(\d+)$/);
    if (!match) return;
    db.prepare('DELETE FROM project_photos WHERE id = ?').run(Number(match[1]));
  }

  async function listProjects(voterId = null) {
    const rows = db
      .prepare(`
        SELECT p.*, COUNT(v.id) AS vote_count
        FROM projects p
        LEFT JOIN votes v ON v.project_id = p.id
        GROUP BY p.id
        ORDER BY CAST(p.code AS INTEGER) ASC, p.id ASC
      `)
      .all();

    let votedProjectId = null;
    if (voterId) {
      const myVote = db
        .prepare('SELECT project_id FROM votes WHERE telegram_user_id = ?')
        .get(String(voterId));
      votedProjectId = myVote ? myVote.project_id : null;
    }

    return rows.map((row) => ({
      id: row.id,
      code: row.code,
      title: row.title,
      studentNames: row.student_names,
      description: row.description,
      category: row.category,
      photoUrl: row.photo_url,
      createdBy: row.created_by,
      createdAt: row.created_at,
      voteCount: Number(row.vote_count || 0),
      userVoted: votedProjectId === row.id
    }));
  }

  async function getProjectById(id) {
    const row = db
      .prepare(`
        SELECT p.*, COUNT(v.id) AS vote_count
        FROM projects p
        LEFT JOIN votes v ON v.project_id = p.id
        WHERE p.id = ?
        GROUP BY p.id
      `)
      .get(Number(id));
    if (!row) return null;
    return {
      id: row.id,
      code: row.code,
      title: row.title,
      studentNames: row.student_names,
      description: row.description,
      category: row.category,
      photoUrl: row.photo_url,
      createdBy: row.created_by,
      createdAt: row.created_at,
      voteCount: Number(row.vote_count || 0)
    };
  }

  async function createProject({ title, studentNames, description, category, photoUrl, createdBy }) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const row = db.prepare("SELECT value FROM settings WHERE key = 'next_project_seq'").get();
      const seq = Number(row?.value || '1');
      const code = String(seq).padStart(3, '0');
      db.prepare(
        "INSERT INTO settings (key, value) VALUES ('next_project_seq', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      ).run(String(seq + 1));

      const result = db
        .prepare(`
          INSERT INTO projects (code, title, student_names, description, category, photo_url, created_by)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          code,
          title.trim(),
          studentNames.trim(),
          description.trim(),
          (category || 'Software & AI').trim(),
          photoUrl,
          createdBy || ''
        );

      db.exec('COMMIT');
      return getProjectById(result.lastInsertRowid);
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  async function updateProject(id, fields) {
    const existing = await getProjectById(id);
    if (!existing) return null;

    const title = fields.title !== undefined ? fields.title.trim() : existing.title;
    const studentNames =
      fields.studentNames !== undefined ? fields.studentNames.trim() : existing.studentNames;
    const description =
      fields.description !== undefined ? fields.description.trim() : existing.description;
    const category = fields.category !== undefined ? fields.category.trim() : existing.category;
    const photoUrl = fields.photoUrl !== undefined ? fields.photoUrl : existing.photoUrl;

    db.prepare(`
      UPDATE projects
      SET title = ?, student_names = ?, description = ?, category = ?, photo_url = ?
      WHERE id = ?
    `).run(title, studentNames, description, category, photoUrl, Number(id));

    return getProjectById(id);
  }

  async function deleteProject(id) {
    const existing = await getProjectById(id);
    if (!existing) return null;
    db.prepare('DELETE FROM projects WHERE id = ?').run(Number(id));
    await deletePhotoByUrl(existing.photoUrl);
    return existing;
  }

  async function castVote({ projectId, userId, username = '', name = '' }) {
    const project = await getProjectById(projectId);
    if (!project) {
      return { ok: false, reason: 'PROJECT_NOT_FOUND' };
    }

    const existingVote = db
      .prepare('SELECT id, project_id FROM votes WHERE telegram_user_id = ?')
      .get(String(userId));

    if (existingVote && existingVote.project_id === Number(projectId)) {
      db.prepare('DELETE FROM votes WHERE telegram_user_id = ?').run(String(userId));
      return { ok: true, action: 'removed', projectId: null };
    }

    db.prepare(`
      INSERT INTO votes (project_id, telegram_user_id, telegram_username, telegram_name)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(telegram_user_id) DO UPDATE SET
        project_id = excluded.project_id,
        telegram_username = excluded.telegram_username,
        telegram_name = excluded.telegram_name,
        created_at = datetime('now')
    `).run(Number(projectId), String(userId), username, name);

    return {
      ok: true,
      action: existingVote ? 'switched' : 'voted',
      projectId: Number(projectId)
    };
  }

  async function createInquiry({
    studentTelegramId,
    studentName,
    studentUsername,
    kind,
    messageText,
    studentMessageId
  }) {
    const res = db
      .prepare(`
        INSERT INTO inquiries (
          student_telegram_id, student_name, student_username, kind, message_text, student_message_id
        ) VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(
        String(studentTelegramId),
        studentName || '',
        studentUsername || '',
        kind || 'question',
        messageText,
        studentMessageId || null
      );
    return db.prepare('SELECT * FROM inquiries WHERE id = ?').get(res.lastInsertRowid);
  }

  async function attachGroupMessage(inquiryId, groupChatId, groupMessageId) {
    db.prepare('UPDATE inquiries SET group_chat_id = ?, group_message_id = ? WHERE id = ?').run(
      String(groupChatId),
      Number(groupMessageId),
      Number(inquiryId)
    );
  }

  async function findInquiryByGroupMessage(groupChatId, groupMessageId) {
    return (
      db
        .prepare('SELECT * FROM inquiries WHERE group_chat_id = ? AND group_message_id = ?')
        .get(String(groupChatId), Number(groupMessageId)) || null
    );
  }

  async function markInquiryReplied(inquiryId, replyText, repliedBy) {
    db.prepare(`
      UPDATE inquiries
      SET admin_reply_text = ?, replied_by = ?, replied_at = datetime('now')
      WHERE id = ?
    `).run(replyText, repliedBy, Number(inquiryId));
  }

  async function getStats() {
    const projectsCount = db.prepare('SELECT COUNT(*) AS c FROM projects').get().c;
    const votesCount = db.prepare('SELECT COUNT(*) AS c FROM votes').get().c;
    const inquiriesTotal = db.prepare('SELECT COUNT(*) AS c FROM inquiries').get().c;
    const inquiriesAnswered = db
      .prepare('SELECT COUNT(*) AS c FROM inquiries WHERE admin_reply_text IS NOT NULL')
      .get().c;
    return {
      projectsCount,
      votesCount,
      inquiriesTotal,
      inquiriesAnswered,
      inquiriesPending: inquiriesTotal - inquiriesAnswered,
      votingOpen: (await getSetting('voting_open', 'true')) === 'true',
      supportGroupId: await getSetting('support_group_id', ''),
      nextProjectCode: await peekNextCode()
    };
  }

  async function listInquiries(limit = 50) {
    return db.prepare('SELECT * FROM inquiries ORDER BY id DESC LIMIT ?').all(Number(limit));
  }

  return {
    driver: 'sqlite',
    getSetting,
    setSetting,
    peekNextCode,
    savePhoto,
    getPhoto,
    deletePhotoByUrl,
    listProjects,
    getProjectById,
    createProject,
    updateProject,
    deleteProject,
    castVote,
    createInquiry,
    attachGroupMessage,
    findInquiryByGroupMessage,
    markInquiryReplied,
    getStats,
    listInquiries,
    close: async () => db.close()
  };
}

/**
 * Automatically selects Neon Serverless Postgres when DATABASE_URL is configured,
 * or falls back to local SQLite when running offline/without DATABASE_URL.
 */
export async function createDatabase(configOrPath) {
  if (typeof configOrPath === 'string') {
    return createSqliteDatabase(configOrPath);
  }
  if (configOrPath?.databaseUrl) {
    return createNeonDatabase(configOrPath.databaseUrl);
  }
  return createSqliteDatabase(configOrPath?.dbPath || ':memory:');
}
