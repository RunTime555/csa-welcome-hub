import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDatabase } from '../db.js';
import { createNeonDatabase } from '../db-neon.js';
import { verifyTelegramInitData } from '../auth.js';
import { createApp } from '../app.js';

function signTelegramInitData(userObj, botToken, authDate = Math.floor(Date.now() / 1000)) {
  const params = new URLSearchParams();
  params.set('auth_date', String(authDate));
  params.set('query_id', 'AAHdF6IQAAAAAN0XohDhrOrc');
  params.set('user', JSON.stringify(userObj));

  const pairs = [];
  for (const [k, v] of params.entries()) {
    pairs.push(`${k}=${v}`);
  }
  pairs.sort();
  const dataCheckString = pairs.join('\n');
  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const hash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
  params.set('hash', hash);
  return params.toString();
}

test('verifyTelegramInitData validates authentic and rejects tampered payloads', () => {
  const token = '123456:TEST_BOT_TOKEN';
  const initData = signTelegramInitData(
    { id: 998877, first_name: 'Abebe', last_name: 'Kebede', username: 'abebe_k' },
    token
  );

  const validRes = verifyTelegramInitData(initData, token);
  assert.equal(validRes.valid, true);
  assert.equal(validRes.user.id, '998877');
  assert.equal(validRes.user.name, 'Abebe Kebede');

  const tampered = initData.replace('Abebe', 'Tampered');
  const invalidRes = verifyTelegramInitData(tampered, token);
  assert.equal(invalidRes.valid, false);
});

test('createNeonDatabase initializes Postgres schema and allocates sequential 001 codes', async () => {
  const calls = [];
  const mockSql = async (strings, ...values) => {
    const query = strings.join('?').replace(/\s+/g, ' ').trim();
    calls.push({ query, values });

    if (query.includes('SELECT COALESCE(MAX(code::integer), 0)')) {
      return [{ max_num: 0 }];
    }
    if (query.includes('UPDATE settings SET value = (value::integer + 1)::text')) {
      return [{ allocated_seq: 1 }];
    }
    if (query.includes('INSERT INTO projects')) {
      return [{ id: 10 }];
    }
    if (query.includes('SELECT p.*, COUNT(v.id)::int AS vote_count')) {
      return [
        {
          id: 10,
          code: '001',
          title: 'Neon Showcase',
          student_names: 'Abebe',
          description: 'Built with Neon',
          category: 'Software & AI',
          photo_url: '/api/photos/1',
          created_by: 'admin',
          created_at: new Date().toISOString(),
          vote_count: 0
        }
      ];
    }
    return [];
  };

  const neonDb = await createNeonDatabase('postgres://mock', mockSql);
  assert.equal(neonDb.driver, 'neon');

  const project = await neonDb.createProject({
    title: 'Neon Showcase',
    studentNames: 'Abebe',
    description: 'Built with Neon',
    category: 'Software & AI',
    photoUrl: '/api/photos/1',
    createdBy: 'admin'
  });

  assert.equal(project.code, '001');
  assert.ok(calls.some((c) => c.query.includes('CREATE TABLE IF NOT EXISTS project_photos')));
  assert.ok(calls.some((c) => c.query.includes('INSERT INTO projects') && c.values[0] === '001'));
});

test('Project codes (001, 002...), admin photo storage (/api/photos/:id), voting, and inquiry tracking', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'csa-hub-test-'));
  const botToken = '999999:TEST_TOKEN';

  const db = await createDatabase(':memory:');
  const config = {
    botToken,
    miniAppUrl: 'https://example.com',
    adminIds: new Set(['1001']),
    adminPasscode: 'secret-pass',
    supportGroupId: '',
    devAllowBrowserVote: false,
    distDir: path.join(tmpDir, 'nonexistent-dist')
  };

  const app = createApp({ db, config });
  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const adminInitData = signTelegramInitData({ id: 1001, first_name: 'CSA', last_name: 'Admin' }, botToken);
  const studentInitData = signTelegramInitData({ id: 2002, first_name: 'Selam', username: 'selam' }, botToken);

  try {
    // 1. Non-admin cannot create a project
    const fdUnauth = new FormData();
    fdUnauth.append('title', 'Unauthorized');
    fdUnauth.append('studentNames', 'Nobody');
    fdUnauth.append('description', 'Should fail');
    fdUnauth.append('photo', new Blob(['fakeimg'], { type: 'image/png' }), 'test.png');

    const unauthRes = await fetch(`${baseUrl}/api/admin/projects`, {
      method: 'POST',
      headers: { 'x-telegram-init-data': studentInitData },
      body: fdUnauth
    });
    assert.equal(unauthRes.status, 403);

    // 2. Admin creates project #001 and #002 with photo stored in DB
    const createProject = async (title, studentNames) => {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('studentNames', studentNames);
      fd.append('description', `${title} description`);
      fd.append('category', 'Software & AI');
      fd.append('photo', new Blob([Buffer.from('PNGDATA')], { type: 'image/png' }), 'proj.png');

      const res = await fetch(`${baseUrl}/api/admin/projects`, {
        method: 'POST',
        headers: { 'x-telegram-init-data': adminInitData },
        body: fd
      });
      assert.equal(res.status, 201);
      return res.json();
    };

    const p1 = await createProject('Campus Map', 'Dawit, Hana');
    assert.equal(p1.project.code, '001');
    assert.match(p1.project.photoUrl, /^\/api\/photos\/\d+$/);

    // Verify stored photo is served cleanly
    const photoRes = await fetch(`${baseUrl}${p1.project.photoUrl}`);
    assert.equal(photoRes.status, 200);
    assert.equal(photoRes.headers.get('content-type'), 'image/png');
    assert.equal(await photoRes.text(), 'PNGDATA');

    const p2 = await createProject('VR Lab', 'Yonas');
    assert.equal(p2.project.code, '002');

    // Delete #001 (and its stored photo) and verify next project gets #003
    const delRes = await fetch(`${baseUrl}/api/admin/projects/${p1.project.id}`, {
      method: 'DELETE',
      headers: { 'x-admin-passcode': 'secret-pass' }
    });
    assert.equal(delRes.status, 200);

    const deletedPhotoRes = await fetch(`${baseUrl}${p1.project.photoUrl}`);
    assert.equal(deletedPhotoRes.status, 404);

    const p3 = await createProject('IoT Farm', 'Mekdes');
    assert.equal(p3.project.code, '003');

    // 3. Student votes for #002, and cannot switch to #003 or re-vote #002 (strict 1 person = 1 project)
    const v1 = await fetch(`${baseUrl}/api/projects/${p2.project.id}/vote`, {
      method: 'POST',
      headers: { 'x-telegram-init-data': studentInitData }
    });
    const v1Json = await v1.json();
    assert.equal(v1.status, 200);
    assert.equal(v1Json.action, 'voted');
    assert.equal(v1Json.userVotedProjectId, p2.project.id);

    const v2 = await fetch(`${baseUrl}/api/projects/${p3.project.id}/vote`, {
      method: 'POST',
      headers: { 'x-telegram-init-data': studentInitData }
    });
    assert.equal(v2.status, 409);

    const vRepeat = await fetch(`${baseUrl}/api/projects/${p2.project.id}/vote`, {
      method: 'POST',
      headers: { 'x-telegram-init-data': studentInitData }
    });
    assert.equal(vRepeat.status, 409);

    const afterVotes = await fetch(`${baseUrl}/api/projects`, {
      headers: { 'x-telegram-init-data': studentInitData }
    }).then((r) => r.json());
    assert.equal(afterVotes.projects.find((x) => x.id === p2.project.id).voteCount, 1);
    assert.equal(afterVotes.projects.find((x) => x.id === p3.project.id).voteCount, 0);

    // 4. Close voting and verify vote rejection for a new student
    const student2InitData = signTelegramInitData({ id: 2003, first_name: 'Dawit', username: 'dawit' }, botToken);
    const closeRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-passcode': 'secret-pass'
      },
      body: JSON.stringify({ votingOpen: false })
    });
    assert.equal(closeRes.status, 200);

    const closedVoteRes = await fetch(`${baseUrl}/api/projects/${p2.project.id}/vote`, {
      method: 'POST',
      headers: { 'x-telegram-init-data': student2InitData }
    });
    assert.equal(closedVoteRes.status, 400);

    // 5. Bot Q&A inquiry -> group message mapping -> admin reply
    const inq = await db.createInquiry({
      studentTelegramId: '2002',
      studentName: 'Selam',
      studentUsername: 'selam',
      kind: 'question',
      messageText: 'When does VR open?',
      studentMessageId: 44
    });
    await db.attachGroupMessage(inq.id, '-100555666', 7788);
    const matched = await db.findInquiryByGroupMessage('-100555666', 7788);
    assert.equal(matched.id, inq.id);
    await db.markInquiryReplied(inq.id, 'VR opens at 5:30 Local Time!', 'CSA Admin');
    const allInq = await db.listInquiries();
    assert.equal(allInq[0].admin_reply_text, 'VR opens at 5:30 Local Time!');
  } finally {
    server.close();
    await db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
