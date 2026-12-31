import { neon } from '@neondatabase/serverless';

function mapProjectRow(row, votedProjectId = null) {
  return {
    id: Number(row.id),
    code: row.code,
    title: row.title,
    studentNames: row.student_names,
    description: row.description,
    category: row.category,
    photoUrl: row.photo_url,
    createdBy: row.created_by || '',
    createdAt: row.created_at,
    voteCount: Number(row.vote_count || 0),
    userVoted: votedProjectId !== null && Number(votedProjectId) === Number(row.id)
  };
}

/**
 * Creates and initializes a Neon Serverless Postgres database adapter.
 */
export async function createNeonDatabase(databaseUrl, customSql = null) {
  const sql = customSql || neon(databaseUrl);

  await sql`
    CREATE TABLE IF NOT EXISTS projects (
      id SERIAL PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      student_names TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Software & AI',
      photo_url TEXT NOT NULL,
      created_by TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS project_photos (
      id SERIAL PRIMARY KEY,
      mime_type TEXT NOT NULL,
      data_base64 TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS votes (
      id SERIAL PRIMARY KEY,
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      telegram_user_id TEXT NOT NULL UNIQUE,
      telegram_username TEXT DEFAULT '',
      telegram_name TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS inquiries (
      id SERIAL PRIMARY KEY,
      student_telegram_id TEXT NOT NULL,
      student_name TEXT DEFAULT '',
      student_username TEXT DEFAULT '',
      kind TEXT NOT NULL DEFAULT 'question',
      message_text TEXT NOT NULL,
      student_message_id BIGINT,
      group_chat_id TEXT,
      group_message_id BIGINT,
      admin_reply_text TEXT,
      replied_by TEXT,
      replied_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `;

  await sql`
    INSERT INTO settings (key, value) VALUES ('voting_open', 'true')
    ON CONFLICT (key) DO NOTHING
  `;

  const maxRows = await sql`
    SELECT COALESCE(MAX(code::integer), 0) AS max_num FROM projects
  `;
  const initialSeq = Number(maxRows[0]?.max_num || 0) + 1;

  await sql`
    INSERT INTO settings (key, value) VALUES ('next_project_seq', ${String(initialSeq)})
    ON CONFLICT (key) DO NOTHING
  `;

  async function getSetting(key, fallback = null) {
    const rows = await sql`SELECT value FROM settings WHERE key = ${key}`;
    return rows[0] ? rows[0].value : fallback;
  }

  async function setSetting(key, value) {
    await sql`
      INSERT INTO settings (key, value) VALUES (${key}, ${String(value)})
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
    `;
  }

  async function peekNextCode() {
    const seq = Number(await getSetting('next_project_seq', '1'));
    return String(seq).padStart(3, '0');
  }

  async function savePhoto({ mimeType, buffer }) {
    const base64 = buffer.toString('base64');
    const rows = await sql`
      INSERT INTO project_photos (mime_type, data_base64)
      VALUES (${mimeType}, ${base64})
      RETURNING id
    `;
    return `/api/photos/${rows[0].id}`;
  }

  async function getPhoto(id) {
    const rows = await sql`
      SELECT mime_type, data_base64 FROM project_photos WHERE id = ${Number(id)}
    `;
    if (!rows[0]) return null;
    return {
      mimeType: rows[0].mime_type,
      buffer: Buffer.from(rows[0].data_base64, 'base64')
    };
  }

  async function deletePhotoByUrl(photoUrl) {
    const match = String(photoUrl || '').match(/^\/api\/photos\/(\d+)$/);
    if (!match) return;
    await sql`DELETE FROM project_photos WHERE id = ${Number(match[1])}`;
  }

  async function listProjects(voterId = null) {
    const rows = await sql`
      SELECT p.*, COUNT(v.id)::int AS vote_count
      FROM projects p
      LEFT JOIN votes v ON v.project_id = p.id
      GROUP BY p.id
      ORDER BY p.code::integer ASC, p.id ASC
    `;

    let votedProjectId = null;
    if (voterId) {
      const voteRows = await sql`
        SELECT project_id FROM votes WHERE telegram_user_id = ${String(voterId)}
      `;
      votedProjectId = voteRows[0] ? Number(voteRows[0].project_id) : null;
    }

    return rows.map((r) => mapProjectRow(r, votedProjectId));
  }

  async function getProjectById(id) {
    const rows = await sql`
      SELECT p.*, COUNT(v.id)::int AS vote_count
      FROM projects p
      LEFT JOIN votes v ON v.project_id = p.id
      WHERE p.id = ${Number(id)}
      GROUP BY p.id
    `;
    return rows[0] ? mapProjectRow(rows[0]) : null;
  }

  async function createProject({ title, studentNames, description, category, photoUrl, createdBy }) {
    // Atomically allocate the next sequential code (001, 002, ...)
    const seqRows = await sql`
      UPDATE settings
      SET value = (value::integer + 1)::text
      WHERE key = 'next_project_seq'
      RETURNING (value::integer - 1) AS allocated_seq
    `;
    const seq = Number(seqRows[0]?.allocated_seq || 1);
    const code = String(seq).padStart(3, '0');

    const inserted = await sql`
      INSERT INTO projects (code, title, student_names, description, category, photo_url, created_by)
      VALUES (
        ${code},
        ${title.trim()},
        ${studentNames.trim()},
        ${description.trim()},
        ${(category || 'Software & AI').trim()},
        ${photoUrl},
        ${createdBy || ''}
      )
      RETURNING id
    `;

    return getProjectById(inserted[0].id);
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

    await sql`
      UPDATE projects
      SET title = ${title},
          student_names = ${studentNames},
          description = ${description},
          category = ${category},
          photo_url = ${photoUrl}
      WHERE id = ${Number(id)}
    `;

    return getProjectById(id);
  }

  async function deleteProject(id) {
    const existing = await getProjectById(id);
    if (!existing) return null;
    await sql`DELETE FROM projects WHERE id = ${Number(id)}`;
    await deletePhotoByUrl(existing.photoUrl);
    return existing;
  }

  async function castVote({ projectId, userId, username = '', name = '' }) {
    const project = await getProjectById(projectId);
    if (!project) {
      return { ok: false, reason: 'PROJECT_NOT_FOUND' };
    }

    const existingRows = await sql`
      SELECT id, project_id FROM votes WHERE telegram_user_id = ${String(userId)}
    `;
    const existingVote = existingRows[0];

    if (existingVote && Number(existingVote.project_id) === Number(projectId)) {
      await sql`DELETE FROM votes WHERE telegram_user_id = ${String(userId)}`;
      return { ok: true, action: 'removed', projectId: null };
    }

    await sql`
      INSERT INTO votes (project_id, telegram_user_id, telegram_username, telegram_name)
      VALUES (${Number(projectId)}, ${String(userId)}, ${username}, ${name})
      ON CONFLICT (telegram_user_id) DO UPDATE SET
        project_id = EXCLUDED.project_id,
        telegram_username = EXCLUDED.telegram_username,
        telegram_name = EXCLUDED.telegram_name,
        created_at = NOW()
    `;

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
    const rows = await sql`
      INSERT INTO inquiries (
        student_telegram_id, student_name, student_username, kind, message_text, student_message_id
      ) VALUES (
        ${String(studentTelegramId)},
        ${studentName || ''},
        ${studentUsername || ''},
        ${kind || 'question'},
        ${messageText},
        ${studentMessageId || null}
      )
      RETURNING *
    `;
    return rows[0];
  }

  async function attachGroupMessage(inquiryId, groupChatId, groupMessageId) {
    await sql`
      UPDATE inquiries
      SET group_chat_id = ${String(groupChatId)}, group_message_id = ${Number(groupMessageId)}
      WHERE id = ${Number(inquiryId)}
    `;
  }

  async function findInquiryByGroupMessage(groupChatId, groupMessageId) {
    const rows = await sql`
      SELECT * FROM inquiries
      WHERE group_chat_id = ${String(groupChatId)} AND group_message_id = ${Number(groupMessageId)}
    `;
    return rows[0] || null;
  }

  async function markInquiryReplied(inquiryId, replyText, repliedBy) {
    await sql`
      UPDATE inquiries
      SET admin_reply_text = ${replyText}, replied_by = ${repliedBy}, replied_at = NOW()
      WHERE id = ${Number(inquiryId)}
    `;
  }

  async function getStats() {
    const [pRow] = await sql`SELECT COUNT(*)::int AS c FROM projects`;
    const [vRow] = await sql`SELECT COUNT(*)::int AS c FROM votes`;
    const [iTotal] = await sql`SELECT COUNT(*)::int AS c FROM inquiries`;
    const [iAns] = await sql`
      SELECT COUNT(*)::int AS c FROM inquiries WHERE admin_reply_text IS NOT NULL
    `;

    const projectsCount = Number(pRow?.c || 0);
    const votesCount = Number(vRow?.c || 0);
    const inquiriesTotal = Number(iTotal?.c || 0);
    const inquiriesAnswered = Number(iAns?.c || 0);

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
    return sql`SELECT * FROM inquiries ORDER BY id DESC LIMIT ${Number(limit)}`;
  }

  return {
    driver: 'neon',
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
    close: async () => {}
  };
}
