'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const multer = require('multer');

const { openDatabase } = require('./lib/db');
const {
  hashPassword,
  verifyPassword,
  checkLoginRateLimit,
  recordFailedLogin,
  clearFailedLogins,
  createAuthHelpers,
} = require('./lib/auth');
const {
  PLATFORMS,
  CATEGORIES,
  LEVELS,
  COVER_PRESETS,
  ALLOWED_MATERIAL_EXTENSIONS,
  ALLOWED_IMAGE_EXTENSIONS,
  isSafeHttpUrl,
  normalizeCoverUrl,
  detectPlatformFromUrl,
  getEmbedInfo,
  getSafeDownloadInfo,
  formatFileSize,
} = require('./lib/media');
const { seedDemoCourses } = require('./lib/seed');

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const SECURE_COOKIES = String(process.env.SECURE_COOKIES || '').toLowerCase() === 'true';
const SEED_DEMO = String(process.env.SEED_DEMO_COURSES ?? 'true').toLowerCase() !== 'false';

const { db, uploadsDir } = openDatabase(DATA_DIR);
const auth = createAuthHelpers(db, { secureCookies: SECURE_COOKIES });

// Optional: bootstrap owner account from environment variables on first launch
(function bootstrapAdminFromEnv() {
  const existing = db.prepare('SELECT COUNT(*) AS count FROM admins').get();
  if (existing.count > 0) return;
  const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const envPassword = process.env.ADMIN_PASSWORD || '';
  const envName = (process.env.ADMIN_NAME || 'Course Instructor').trim();
  if (envEmail && envPassword.length >= 8) {
    db.prepare('INSERT INTO admins (name, email, password_hash) VALUES (?, ?, ?)').run(
      envName || 'Course Instructor',
      envEmail,
      hashPassword(envPassword)
    );
    console.log(`[auth] Owner account initialized from environment variables for ${envEmail}`);
  }
})();

if (SEED_DEMO) {
  const seeded = seedDemoCourses(db);
  if (seeded) console.log('[db] Seeded starter multi-platform college courses.');
}

// Helper: clean removal of an uploaded file inside uploadsDir
function deleteStoredFile(filename) {
  if (!filename || typeof filename !== 'string') return;
  const safeBase = path.basename(filename);
  if (safeBase !== filename) return;
  const fullPath = path.resolve(uploadsDir, safeBase);
  if (!fullPath.startsWith(uploadsDir + path.sep)) return;
  try {
    if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
  } catch (err) {
    console.warn('[files] Failed to remove file:', safeBase, err.message);
  }
}

// Multer storage with server-generated random filenames and strict extension allowlist
function makeDiskStorage() {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = /^[.a-z0-9]{2,8}$/.test(ext) ? ext : '';
      cb(null, `${crypto.randomUUID()}${safeExt}`);
    },
  });
}

const uploadMaterial = multer({
  storage: makeDiskStorage(),
  limits: { fileSize: 100 * 1024 * 1024 }, // 100 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MATERIAL_EXTENSIONS.has(ext)) {
      return cb(new Error(`File type "${ext || 'unknown'}" is not permitted. Upload PDF, video, audio, Office, image, text, or ZIP files.`));
    }
    cb(null, true);
  },
});

const uploadCover = multer({
  storage: makeDiskStorage(),
  limits: { fileSize: 8 * 1024 * 1024 }, // 8 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
      return cb(new Error('Cover image must be PNG, JPG, JPEG, or WEBP.'));
    }
    cb(null, true);
  },
});

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '1mb' }));

function cleanText(val, maxLen = 500) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function getSetupRequired() {
  const row = db.prepare('SELECT COUNT(*) AS count FROM admins').get();
  return row.count === 0;
}

function mapCourseRow(row) {
  const avg = row.avg_rating !== null && row.avg_rating !== undefined ? Number(Number(row.avg_rating).toFixed(1)) : 0;
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    subtitle: row.subtitle,
    description: row.description,
    category: row.category,
    level: row.level,
    platform: row.platform,
    instructor: row.instructor,
    duration: row.duration,
    externalUrl: row.external_url,
    coverUrl: row.cover_url,
    status: row.status,
    featured: Boolean(row.featured),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    avgRating: avg,
    reviewCount: Number(row.review_count || 0),
    itemCount: Number(row.item_count || 0),
    fileCount: Number(row.file_count || 0),
  };
}

function mapItemRow(row) {
  const embed = row.item_type === 'link' ? getEmbedInfo(row.url) : { kind: 'none', embedUrl: null, platform: 'Self-Hosted' };
  const downloadInfo = row.item_type === 'file' && row.stored_filename ? getSafeDownloadInfo(row.stored_filename) : null;
  return {
    id: row.id,
    courseId: row.course_id,
    moduleTitle: row.module_title,
    title: row.title,
    itemType: row.item_type,
    url: row.url,
    fileUrl: row.item_type === 'file' && row.stored_filename ? `/api/files/${encodeURIComponent(row.stored_filename)}` : null,
    originalFilename: row.original_filename,
    mimeType: row.mime_type || (downloadInfo ? downloadInfo.mimeType : ''),
    fileSize: Number(row.file_size || 0),
    fileSizeLabel: row.file_size ? formatFileSize(row.file_size) : '',
    inlinePreview: downloadInfo ? downloadInfo.inline : false,
    contentText: row.content_text,
    duration: row.duration,
    position: Number(row.position || 0),
    embedKind: embed.kind,
    embedUrl: embed.embedUrl,
    detectedPlatform: row.item_type === 'link' ? embed.platform : 'Self-Hosted',
    createdAt: row.created_at,
  };
}

function queryCourses({ includeDrafts = false, search = '', category = '', platform = '', sort = 'featured' } = {}) {
  const where = [];
  const params = [];

  if (!includeDrafts) {
    where.push(`c.status = 'published'`);
  }
  if (category && category !== 'All') {
    where.push('c.category = ?');
    params.push(category);
  }
  if (platform && platform !== 'All') {
    where.push('c.platform = ?');
    params.push(platform);
  }
  if (search) {
    const q = `%${search.toLowerCase()}%`;
    where.push(`(
      LOWER(c.title) LIKE ? OR
      LOWER(c.subtitle) LIKE ? OR
      LOWER(c.description) LIKE ? OR
      LOWER(c.code) LIKE ? OR
      LOWER(c.instructor) LIKE ? OR
      LOWER(c.category) LIKE ? OR
      LOWER(c.platform) LIKE ?
    )`);
    params.push(q, q, q, q, q, q, q);
  }

  const orderMap = {
    featured: 'c.featured DESC, avg_rating DESC, c.created_at DESC',
    rating: 'avg_rating DESC, review_count DESC, c.created_at DESC',
    newest: 'c.created_at DESC, c.id DESC',
    title: 'LOWER(c.title) ASC',
    platform: 'LOWER(c.platform) ASC, LOWER(c.title) ASC',
  };
  const orderBy = orderMap[sort] || orderMap.featured;
  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const sql = `
    SELECT
      c.*,
      COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.course_id = c.id), 0) AS avg_rating,
      (SELECT COUNT(*) FROM reviews r WHERE r.course_id = c.id) AS review_count,
      (SELECT COUNT(*) FROM course_items i WHERE i.course_id = c.id) AS item_count,
      (SELECT COUNT(*) FROM course_items i WHERE i.course_id = c.id AND i.item_type = 'file') AS file_count
    FROM courses c
    ${whereClause}
    ORDER BY ${orderBy}
  `;

  return db.prepare(sql).all(...params).map(mapCourseRow);
}

// ---------------------------------------------------------------------------
// Public Metadata & Auth Endpoints
// ---------------------------------------------------------------------------

app.get('/api/meta', (req, res) => {
  const admin = auth.getAdminFromRequest(req);
  res.json({
    platforms: PLATFORMS,
    categories: CATEGORIES,
    levels: LEVELS,
    coverPresets: COVER_PRESETS,
    setupRequired: getSetupRequired(),
    admin: admin ? { id: admin.id, name: admin.name, email: admin.email } : null,
  });
});

app.get('/api/auth/me', (req, res) => {
  const admin = auth.getAdminFromRequest(req);
  res.json({
    setupRequired: getSetupRequired(),
    admin: admin ? { id: admin.id, name: admin.name, email: admin.email } : null,
  });
});

// One-time owner account creation — permanently locked once an admin exists
app.post('/api/auth/setup', (req, res) => {
  if (!getSetupRequired()) {
    return res.status(403).json({ error: 'Owner account is already configured. Please sign in.' });
  }
  const name = cleanText(req.body?.name, 80) || 'Course Instructor';
  const email = cleanText(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  const passwordHash = hashPassword(password);
  const result = db
    .prepare('INSERT INTO admins (name, email, password_hash) VALUES (?, ?, ?)')
    .run(name, email, passwordHash);
  const adminId = Number(result.lastInsertRowid);
  const { rawToken } = auth.createSession(adminId);
  auth.issueAdminCookie(res, rawToken);

  res.status(201).json({
    admin: { id: adminId, name, email },
  });
});

app.post('/api/auth/login', (req, res) => {
  if (getSetupRequired()) {
    return res.status(409).json({ error: 'Please complete initial owner setup first.', setupRequired: true });
  }
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const limit = checkLoginRateLimit(ip);
  if (!limit.allowed) {
    return res.status(429).json({
      error: `Too many failed sign-in attempts. Please wait ${Math.ceil(limit.retrySec / 60)} minutes.`,
    });
  }

  const email = cleanText(req.body?.email, 160).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const row = db.prepare('SELECT id, name, email, password_hash FROM admins WHERE email = ?').get(email);

  if (!row || !verifyPassword(password, row.password_hash)) {
    recordFailedLogin(ip);
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }

  clearFailedLogins(ip);
  const { rawToken } = auth.createSession(row.id);
  auth.issueAdminCookie(res, rawToken);

  res.json({
    admin: { id: row.id, name: row.name, email: row.email },
  });
});

app.post('/api/auth/logout', (req, res) => {
  auth.revokeAdminCookie(req, res);
  res.json({ ok: true });
});

app.put('/api/auth/account', auth.requireAdmin, (req, res) => {
  const name = cleanText(req.body?.name, 80);
  const email = cleanText(req.body?.email, 160).toLowerCase();
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  const row = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.admin.id);
  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  const finalName = name || row.name;
  const finalEmail = email || row.email;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(finalEmail)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  let finalHash = row.password_hash;
  if (newPassword) {
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    finalHash = hashPassword(newPassword);
  }

  db.prepare('UPDATE admins SET name = ?, email = ?, password_hash = ? WHERE id = ?').run(
    finalName,
    finalEmail,
    finalHash,
    row.id
  );

  res.json({ admin: { id: row.id, name: finalName, email: finalEmail } });
});

// ---------------------------------------------------------------------------
// Student-Facing Catalog, Course Player & Ratings Endpoints
// ---------------------------------------------------------------------------

app.get('/api/courses', (req, res) => {
  const admin = auth.getAdminFromRequest(req);
  const includeDrafts = Boolean(admin && req.query.includeDrafts === '1');
  const courses = queryCourses({
    includeDrafts,
    search: cleanText(req.query.q || '', 120),
    category: cleanText(req.query.category || '', 80),
    platform: cleanText(req.query.platform || '', 80),
    sort: cleanText(req.query.sort || 'featured', 30),
  });
  res.json({ courses });
});

app.get('/api/courses/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid course ID.' });
  }

  const admin = auth.getAdminFromRequest(req);
  const row = db
    .prepare(
      `SELECT
        c.*,
        COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.course_id = c.id), 0) AS avg_rating,
        (SELECT COUNT(*) FROM reviews r WHERE r.course_id = c.id) AS review_count,
        (SELECT COUNT(*) FROM course_items i WHERE i.course_id = c.id) AS item_count,
        (SELECT COUNT(*) FROM course_items i WHERE i.course_id = c.id AND i.item_type = 'file') AS file_count
      FROM courses c
      WHERE c.id = ?`
    )
    .get(id);

  if (!row || (row.status !== 'published' && !admin)) {
    return res.status(404).json({ error: 'Course not found.' });
  }

  const items = db
    .prepare('SELECT * FROM course_items WHERE course_id = ? ORDER BY position ASC, id ASC')
    .all(id)
    .map(mapItemRow);

  const studentToken = auth.getStudentToken(req);
  const reviewRows = db
    .prepare('SELECT id, student_name, rating, comment, student_token, created_at, updated_at FROM reviews WHERE course_id = ? ORDER BY updated_at DESC, id DESC')
    .all(id);

  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let myReview = null;
  const reviews = reviewRows.map((r) => {
    breakdown[r.rating] = (breakdown[r.rating] || 0) + 1;
    const isMine = Boolean(studentToken && r.student_token === studentToken);
    const publicObj = {
      id: r.id,
      studentName: r.student_name,
      rating: r.rating,
      comment: r.comment,
      isMine,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
    if (isMine) myReview = publicObj;
    return publicObj;
  });

  res.json({
    course: mapCourseRow(row),
    items,
    reviews,
    ratingBreakdown: breakdown,
    myReview,
  });
});

// Students can rate & review published courses (and update their own review)
app.post('/api/courses/:id/reviews', (req, res) => {
  const courseId = Number(req.params.id);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: 'Invalid course ID.' });
  }

  const course = db.prepare(`SELECT id FROM courses WHERE id = ? AND status = 'published'`).get(courseId);
  if (!course) {
    return res.status(404).json({ error: 'Course not found.' });
  }

  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: 'Please select a rating between 1 and 5 stars.' });
  }
  const studentName = cleanText(req.body?.studentName, 60) || 'Student';
  const comment = cleanText(req.body?.comment, 1200);

  const studentToken = auth.ensureStudentToken(req, res);
  const existing = db
    .prepare('SELECT id FROM reviews WHERE course_id = ? AND student_token = ?')
    .get(courseId, studentToken);

  if (existing) {
    db.prepare(
      `UPDATE reviews
       SET student_name = ?, rating = ?, comment = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(studentName, rating, comment, existing.id);
  } else {
    db.prepare(
      `INSERT INTO reviews (course_id, student_token, student_name, rating, comment)
       VALUES (?, ?, ?, ?, ?)`
    ).run(courseId, studentToken, studentName, rating, comment);
  }

  const stats = db
    .prepare('SELECT COALESCE(AVG(rating), 0) AS avg_rating, COUNT(*) AS review_count FROM reviews WHERE course_id = ?')
    .get(courseId);

  res.status(existing ? 200 : 201).json({
    ok: true,
    updated: Boolean(existing),
    avgRating: Number(Number(stats.avg_rating).toFixed(1)),
    reviewCount: Number(stats.review_count),
  });
});

app.get('/api/my-ratings', (req, res) => {
  const studentToken = auth.getStudentToken(req);
  if (!studentToken) return res.json({ ratings: [] });
  const rows = db
    .prepare(
      `SELECT r.course_id, r.rating, r.comment, r.updated_at, c.title, c.code, c.cover_url, c.platform, c.category
       FROM reviews r
       JOIN courses c ON c.id = r.course_id
       WHERE r.student_token = ? AND c.status = 'published'
       ORDER BY r.updated_at DESC`
    )
    .all(studentToken);
  res.json({
    ratings: rows.map((r) => ({
      courseId: r.course_id,
      rating: r.rating,
      comment: r.comment,
      updatedAt: r.updated_at,
      title: r.title,
      code: r.code,
      coverUrl: r.cover_url,
      platform: r.platform,
      category: r.category,
    })),
  });
});

// Safe file serving with HTTP Range support (for video/audio seeking) & attachment disposition for non-media files
app.get('/api/files/:filename', (req, res) => {
  const requested = path.basename(String(req.params.filename || ''));
  if (!requested || !/^[a-zA-Z0-9._-]+$/.test(requested)) {
    return res.status(400).json({ error: 'Invalid filename.' });
  }
  const fullPath = path.resolve(uploadsDir, requested);
  if (!fullPath.startsWith(uploadsDir + path.sep) || !fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'File not found.' });
  }

  const stat = fs.statSync(fullPath);
  const { mimeType, inline } = getSafeDownloadInfo(requested);

  // If this file belongs to a draft course, restrict access to admin
  const linkedItem = db
    .prepare(
      `SELECT i.original_filename, c.status
       FROM course_items i
       JOIN courses c ON c.id = i.course_id
       WHERE i.stored_filename = ?`
    )
    .get(requested);

  if (linkedItem && linkedItem.status !== 'published' && !auth.getAdminFromRequest(req)) {
    return res.status(403).json({ error: 'This material is not published yet.' });
  }

  const downloadName = (linkedItem?.original_filename || requested).replace(/["\r\n]/g, '_');
  const forceDownload = req.query.download === '1';

  res.setHeader('Content-Type', mimeType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    forceDownload || !inline ? `attachment; filename="${downloadName}"` : `inline; filename="${downloadName}"`
  );

  const range = req.headers.range;
  if (range) {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (!match) return res.status(416).end();
    const start = Number(match[1]);
    const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
    if (start >= stat.size || start > end) return res.status(416).end();
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
    res.setHeader('Content-Length', end - start + 1);
    fs.createReadStream(fullPath, { start, end }).pipe(res);
  } else {
    res.setHeader('Content-Length', stat.size);
    fs.createReadStream(fullPath).pipe(res);
  }
});

// ---------------------------------------------------------------------------
// Owner / Instructor-Only Studio Endpoints (strictly protected by requireAdmin)
// ---------------------------------------------------------------------------

app.get('/api/admin/stats', auth.requireAdmin, (_req, res) => {
  const courseStats = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
        SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS drafts
      FROM courses`
    )
    .get();

  const itemCount = db.prepare('SELECT COUNT(*) AS count FROM course_items').get().count;
  const fileCount = db.prepare(`SELECT COUNT(*) AS count FROM course_items WHERE item_type = 'file'`).get().count;
  const reviewStats = db
    .prepare('SELECT COUNT(*) AS count, COALESCE(AVG(rating), 0) AS avg_rating FROM reviews')
    .get();

  const recentReviews = db
    .prepare(
      `SELECT r.id, r.course_id, r.student_name, r.rating, r.comment, r.updated_at, c.title AS course_title, c.code AS course_code
       FROM reviews r
       JOIN courses c ON c.id = r.course_id
       ORDER BY r.updated_at DESC, r.id DESC
       LIMIT 30`
    )
    .all()
    .map((r) => ({
      id: r.id,
      courseId: r.course_id,
      courseTitle: r.course_title,
      courseCode: r.course_code,
      studentName: r.student_name,
      rating: r.rating,
      comment: r.comment,
      updatedAt: r.updated_at,
    }));

  res.json({
    courses: {
      total: Number(courseStats.total || 0),
      published: Number(courseStats.published || 0),
      drafts: Number(courseStats.drafts || 0),
    },
    items: Number(itemCount || 0),
    files: Number(fileCount || 0),
    reviews: {
      count: Number(reviewStats.count || 0),
      avgRating: Number(Number(reviewStats.avg_rating || 0).toFixed(1)),
    },
    recentReviews,
  });
});

app.post('/api/utils/detect-url', auth.requireAdmin, (req, res) => {
  const url = cleanText(req.body?.url, 1000);
  if (!isSafeHttpUrl(url)) {
    return res.json({ valid: false, platform: 'Other', embedKind: 'none', embedUrl: null });
  }
  const info = getEmbedInfo(url);
  res.json({
    valid: true,
    platform: info.platform,
    embedKind: info.kind,
    embedUrl: info.embedUrl,
  });
});

app.post('/api/courses', auth.requireAdmin, (req, res) => {
  const title = cleanText(req.body?.title, 180);
  if (!title) return res.status(400).json({ error: 'Course title is required.' });

  const code = cleanText(req.body?.code, 30);
  const subtitle = cleanText(req.body?.subtitle, 280);
  const description = cleanText(req.body?.description, 5000);
  const category = CATEGORIES.includes(req.body?.category) ? req.body.category : CATEGORIES[0];
  const level = LEVELS.includes(req.body?.level) ? req.body.level : 'All Levels';
  const externalUrl = cleanText(req.body?.externalUrl, 1000);
  if (externalUrl && !isSafeHttpUrl(externalUrl)) {
    return res.status(400).json({ error: 'External course URL must start with http:// or https://.' });
  }
  const detected = externalUrl ? detectPlatformFromUrl(externalUrl) : 'Self-Hosted';
  const platform = PLATFORMS.includes(req.body?.platform) ? req.body.platform : detected;
  const instructor = cleanText(req.body?.instructor, 140) || req.admin.name;
  const duration = cleanText(req.body?.duration, 60);
  const coverUrl = normalizeCoverUrl(req.body?.coverUrl);
  const status = req.body?.status === 'draft' ? 'draft' : 'published';
  const featured = req.body?.featured ? 1 : 0;

  const result = db
    .prepare(
      `INSERT INTO courses (
        code, title, subtitle, description, category, level, platform,
        instructor, duration, external_url, cover_url, status, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(code, title, subtitle, description, category, level, platform, instructor, duration, externalUrl, coverUrl, status, featured);

  const courseId = Number(result.lastInsertRowid);

  // Convenience: if an external course URL was supplied, optionally add it as the first lesson
  if (externalUrl && req.body?.autoAddPrimaryLink !== false) {
    db.prepare(
      `INSERT INTO course_items (course_id, module_title, title, item_type, url, content_text, duration, position)
       VALUES (?, 'Course Content', ?, 'link', ?, ?, ?, 0)`
    ).run(courseId, `${platform} — Main Course`, externalUrl, subtitle || 'Open or watch the main course material.', duration || '');
  }

  const created = db
    .prepare(
      `SELECT c.*, 0 AS avg_rating, 0 AS review_count,
        (SELECT COUNT(*) FROM course_items i WHERE i.course_id = c.id) AS item_count,
        0 AS file_count
       FROM courses c WHERE c.id = ?`
    )
    .get(courseId);

  res.status(201).json({ course: mapCourseRow(created) });
});

app.put('/api/courses/:id', auth.requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM courses WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Course not found.' });

  const title = cleanText(req.body?.title ?? existing.title, 180);
  if (!title) return res.status(400).json({ error: 'Course title is required.' });

  const externalUrl = req.body?.externalUrl !== undefined ? cleanText(req.body.externalUrl, 1000) : existing.external_url;
  if (externalUrl && !isSafeHttpUrl(externalUrl)) {
    return res.status(400).json({ error: 'External course URL must start with http:// or https://.' });
  }

  const code = req.body?.code !== undefined ? cleanText(req.body.code, 30) : existing.code;
  const subtitle = req.body?.subtitle !== undefined ? cleanText(req.body.subtitle, 280) : existing.subtitle;
  const description = req.body?.description !== undefined ? cleanText(req.body.description, 5000) : existing.description;
  const category = req.body?.category && CATEGORIES.includes(req.body.category) ? req.body.category : existing.category;
  const level = req.body?.level && LEVELS.includes(req.body.level) ? req.body.level : existing.level;
  const platform = req.body?.platform && PLATFORMS.includes(req.body.platform) ? req.body.platform : existing.platform;
  const instructor = req.body?.instructor !== undefined ? cleanText(req.body.instructor, 140) : existing.instructor;
  const duration = req.body?.duration !== undefined ? cleanText(req.body.duration, 60) : existing.duration;
  const coverUrl = req.body?.coverUrl !== undefined ? normalizeCoverUrl(req.body.coverUrl) : existing.cover_url;
  const status = req.body?.status === 'draft' ? 'draft' : req.body?.status === 'published' ? 'published' : existing.status;
  const featured = req.body?.featured !== undefined ? (req.body.featured ? 1 : 0) : existing.featured;

  db.prepare(
    `UPDATE courses SET
      code = ?, title = ?, subtitle = ?, description = ?, category = ?, level = ?,
      platform = ?, instructor = ?, duration = ?, external_url = ?, cover_url = ?,
      status = ?, featured = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(code, title, subtitle, description, category, level, platform, instructor, duration, externalUrl, coverUrl, status, featured, id);

  const updated = db
    .prepare(
      `SELECT c.*,
        COALESCE((SELECT AVG(r.rating) FROM reviews r WHERE r.course_id = c.id), 0) AS avg_rating,
        (SELECT COUNT(*) FROM reviews r WHERE r.course_id = c.id) AS review_count,
        (SELECT COUNT(*) FROM course_items i WHERE i.course_id = c.id) AS item_count,
        (SELECT COUNT(*) FROM course_items i WHERE i.course_id = c.id AND i.item_type = 'file') AS file_count
       FROM courses c WHERE c.id = ?`
    )
    .get(id);

  res.json({ course: mapCourseRow(updated) });
});

app.delete('/api/courses/:id', auth.requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, cover_url FROM courses WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Course not found.' });

  const fileRows = db
    .prepare(`SELECT stored_filename FROM course_items WHERE course_id = ? AND stored_filename != ''`)
    .all(id);

  db.prepare('DELETE FROM courses WHERE id = ?').run(id);
  for (const row of fileRows) deleteStoredFile(row.stored_filename);
  if (existing.cover_url && existing.cover_url.startsWith('/api/files/')) {
    deleteStoredFile(decodeURIComponent(existing.cover_url.replace('/api/files/', '')));
  }

  res.json({ ok: true });
});

app.post('/api/courses/:id/cover', auth.requireAdmin, (req, res) => {
  uploadCover.single('cover')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT id, cover_url FROM courses WHERE id = ?').get(id);
    if (!existing) {
      if (req.file) deleteStoredFile(req.file.filename);
      return res.status(404).json({ error: 'Course not found.' });
    }
    if (!req.file) return res.status(400).json({ error: 'Please select an image file.' });

    const newCoverUrl = `/api/files/${encodeURIComponent(req.file.filename)}`;
    db.prepare(`UPDATE courses SET cover_url = ?, updated_at = datetime('now') WHERE id = ?`).run(newCoverUrl, id);
    if (existing.cover_url && existing.cover_url.startsWith('/api/files/')) {
      deleteStoredFile(decodeURIComponent(existing.cover_url.replace('/api/files/', '')));
    }
    res.json({ coverUrl: newCoverUrl });
  });
});

app.post('/api/upload-cover', auth.requireAdmin, (req, res) => {
  uploadCover.single('cover')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    if (!req.file) return res.status(400).json({ error: 'Please select an image file.' });
    res.status(201).json({ coverUrl: `/api/files/${encodeURIComponent(req.file.filename)}` });
  });
});

app.post('/api/courses/:id/items', auth.requireAdmin, (req, res) => {
  uploadMaterial.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });

    const courseId = Number(req.params.id);
    const course = db.prepare('SELECT id FROM courses WHERE id = ?').get(courseId);
    if (!course) {
      if (req.file) deleteStoredFile(req.file.filename);
      return res.status(404).json({ error: 'Course not found.' });
    }

    const itemType = cleanText(req.body?.itemType, 20);
    if (!['link', 'file', 'note'].includes(itemType)) {
      if (req.file) deleteStoredFile(req.file.filename);
      return res.status(400).json({ error: 'Item type must be link, file, or note.' });
    }

    const moduleTitle = cleanText(req.body?.moduleTitle, 120) || 'Course Content';
    const title = cleanText(req.body?.title, 180) || (req.file ? req.file.originalname : '');
    if (!title) {
      if (req.file) deleteStoredFile(req.file.filename);
      return res.status(400).json({ error: 'Lesson or material title is required.' });
    }

    const contentText = cleanText(req.body?.contentText, 12000);
    const duration = cleanText(req.body?.duration, 60);
    const maxPos = db.prepare('SELECT COALESCE(MAX(position), -1) AS max_pos FROM course_items WHERE course_id = ?').get(courseId).max_pos;
    const position = Number(maxPos) + 1;

    let url = '';
    let storedFilename = '';
    let originalFilename = '';
    let mimeType = '';
    let fileSize = 0;

    if (itemType === 'link') {
      url = cleanText(req.body?.url, 1200);
      if (!isSafeHttpUrl(url)) {
        return res.status(400).json({ error: 'Please provide a valid http:// or https:// URL.' });
      }
    } else if (itemType === 'file') {
      if (!req.file) {
        return res.status(400).json({ error: 'Please choose a file to upload.' });
      }
      storedFilename = req.file.filename;
      originalFilename = cleanText(req.file.originalname, 200);
      mimeType = getSafeDownloadInfo(storedFilename).mimeType;
      fileSize = req.file.size;
    } else if (itemType === 'note') {
      if (!contentText) {
        return res.status(400).json({ error: 'Please write reading notes content.' });
      }
    }

    const result = db
      .prepare(
        `INSERT INTO course_items (
          course_id, module_title, title, item_type, url, stored_filename,
          original_filename, mime_type, file_size, content_text, duration, position
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(courseId, moduleTitle, title, itemType, url, storedFilename, originalFilename, mimeType, fileSize, contentText, duration, position);

    db.prepare(`UPDATE courses SET updated_at = datetime('now') WHERE id = ?`).run(courseId);
    const item = db.prepare('SELECT * FROM course_items WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ item: mapItemRow(item) });
  });
});

app.put('/api/items/:id', auth.requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM course_items WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Item not found.' });

  const moduleTitle = req.body?.moduleTitle !== undefined ? cleanText(req.body.moduleTitle, 120) || 'Course Content' : existing.module_title;
  const title = req.body?.title !== undefined ? cleanText(req.body.title, 180) : existing.title;
  if (!title) return res.status(400).json({ error: 'Title is required.' });
  const contentText = req.body?.contentText !== undefined ? cleanText(req.body.contentText, 12000) : existing.content_text;
  const duration = req.body?.duration !== undefined ? cleanText(req.body.duration, 60) : existing.duration;
  let url = existing.url;
  if (existing.item_type === 'link' && req.body?.url !== undefined) {
    url = cleanText(req.body.url, 1200);
    if (!isSafeHttpUrl(url)) {
      return res.status(400).json({ error: 'Please provide a valid http:// or https:// URL.' });
    }
  }

  db.prepare(
    'UPDATE course_items SET module_title = ?, title = ?, url = ?, content_text = ?, duration = ? WHERE id = ?'
  ).run(moduleTitle, title, url, contentText, duration, id);

  const updated = db.prepare('SELECT * FROM course_items WHERE id = ?').get(id);
  res.json({ item: mapItemRow(updated) });
});

app.delete('/api/items/:id', auth.requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM course_items WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Item not found.' });

  db.prepare('DELETE FROM course_items WHERE id = ?').run(id);
  if (existing.stored_filename) deleteStoredFile(existing.stored_filename);
  res.json({ ok: true });
});

app.post('/api/courses/:id/items/reorder', auth.requireAdmin, (req, res) => {
  const courseId = Number(req.params.id);
  const orderedIds = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds.map(Number) : [];
  if (!orderedIds.length) return res.status(400).json({ error: 'orderedIds required.' });

  const stmt = db.prepare('UPDATE course_items SET position = ? WHERE id = ? AND course_id = ?');
  db.exec('BEGIN');
  try {
    orderedIds.forEach((itemId, idx) => {
      if (Number.isInteger(itemId) && itemId > 0) stmt.run(idx, itemId, courseId);
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  res.json({ ok: true });
});

app.delete('/api/reviews/:id', auth.requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM reviews WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Review not found.' });
  db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
  res.json({ ok: true });
});

// Static frontend files (proper PWA headers for Android & iOS)
app.use(
  express.static(path.join(__dirname, 'public'), {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.webmanifest')) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      } else if (filePath.endsWith('sw.js')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Service-Worker-Allowed', '/');
      }
    },
  })
);

// Fallback 404 for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// SPA fallback
app.use((_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Error handler
app.use((err, _req, res, _next) => {
  console.error('[server error]', err);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`ScholarShelf running at http://localhost:${PORT} (listening on ${HOST})`);
  if (getSetupRequired()) {
    console.log('No owner account configured yet. Open #/admin to complete one-time owner setup.');
  }
});
