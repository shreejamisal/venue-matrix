const express = require('express');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize SQLite Database
const db = new DatabaseSync(path.join(__dirname, 'venuematrix.db'));

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS admin_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    password_hash TEXT NOT NULL,
    last_admin_name TEXT NOT NULL DEFAULT 'Prof. Rajesh Raikwar',
    last_admin_role TEXT NOT NULL DEFAULT 'Faculty'
  );

  CREATE TABLE IF NOT EXISTS admin_access_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_name TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    accessed_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS halls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    capacity INTEGER NOT NULL,
    is_outdoor INTEGER NOT NULL DEFAULT 0,
    has_projector INTEGER NOT NULL DEFAULT 0,
    has_mics INTEGER NOT NULL DEFAULT 0,
    has_stage_lights INTEGER NOT NULL DEFAULT 0,
    facilities_summary TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    hall_id INTEGER NOT NULL,
    event_name TEXT NOT NULL,
    organizer_name TEXT NOT NULL,
    booking_date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    crowd_size INTEGER NOT NULL,
    needs_projector INTEGER NOT NULL DEFAULT 0,
    needs_mics INTEGER NOT NULL DEFAULT 0,
    needs_stage_lights INTEGER NOT NULL DEFAULT 0,
    approval_stage TEXT NOT NULL DEFAULT 'PENDING_FACULTY',
    status TEXT NOT NULL DEFAULT 'Pending Approval',
    reviewed_by TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (hall_id) REFERENCES halls(id)
  );
`);

function hashPassword(plain) {
  return crypto.createHash('sha256').update(String(plain)).digest('hex');
}

// Seed default admin password: vit@admin.cs123890
const DEFAULT_ADMIN_PASSWORD = 'vit@admin.cs123890';
const existingConfig = db.prepare('SELECT id FROM admin_config WHERE id = 1').get();
if (!existingConfig) {
  db.prepare(`
    INSERT INTO admin_config (id, password_hash, last_admin_name, last_admin_role)
    VALUES (1, ?, 'Prof. Rajesh Raikwar', 'Faculty')
  `).run(hashPassword(DEFAULT_ADMIN_PASSWORD));
}

// Seed VIT Pune Campus Halls (matching PPT slides 10 & 11)
const hallCount = db.prepare('SELECT COUNT(*) AS cnt FROM halls').get().cnt;
if (hallCount === 0) {
  const insertHall = db.prepare(`
    INSERT INTO halls (name, capacity, is_outdoor, has_projector, has_mics, has_stage_lights, facilities_summary)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const seedHalls = [
    ['Sharad Arena', 550, 0, 1, 1, 1, 'Projector, Mics, Stage Lights'],
    ['New Seminar Hall', 150, 0, 1, 1, 0, 'Projector, 2 Mics, AC'],
    ['Old Seminar Hall', 150, 0, 1, 1, 1, 'Projector, Mics, Stage Lights'],
    ['Conference Room', 40, 0, 1, 1, 0, '40 Seats, Smart TV, Conferencing'],
    ['Boat Club / Lawn', 250, 1, 0, 1, 1, 'Outdoor Setup, 200+ Chairs, PA & Lights']
  ];

  for (const h of seedHalls) {
    insertHall.run(...h);
  }
}

// Seed sample bookings so Live Schedule & Approval Dashboard work immediately
const bookingCount = db.prepare('SELECT COUNT(*) AS cnt FROM bookings').get().cnt;
if (bookingCount === 0) {
  const hallsByName = {};
  for (const row of db.prepare('SELECT id, name FROM halls').all()) {
    hallsByName[row.name] = row.id;
  }

  const insertBooking = db.prepare(`
    INSERT INTO bookings (
      hall_id, event_name, organizer_name, booking_date, start_time, end_time,
      crowd_size, needs_projector, needs_mics, needs_stage_lights,
      approval_stage, status, reviewed_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const now = new Date().toISOString();
  insertBooking.run(
    hallsByName['Sharad Arena'], 'EDI Project Exhibition', 'CS-I Group 9',
    '2026-11-16', '09:00', '12:00', 500, 1, 1, 1,
    'APPROVED', 'Approved', 'Admin Office', now
  );
  insertBooking.run(
    hallsByName['Sharad Arena'], 'Cultural Club Rehearsal', 'Cultural Club',
    '2026-11-16', '16:00', '18:00', 350, 0, 1, 1,
    'APPROVED', 'Approved', 'Admin Office', now
  );
  insertBooking.run(
    hallsByName['New Seminar Hall'], 'Guest Lecture: AI', 'DESH Dept',
    '2026-11-16', '10:00', '12:00', 140, 1, 1, 0,
    'APPROVED', 'Approved', 'Admin Office', now
  );
  insertBooking.run(
    hallsByName['New Seminar Hall'], 'Tech Quiz Prelims', 'AI Club',
    '2026-11-20', '14:00', '16:00', 150, 1, 1, 0,
    'PENDING_FACULTY', 'Pending Approval', null, now
  );
  insertBooking.run(
    hallsByName['Old Seminar Hall'], 'Exam Seating', 'Examination Cell',
    '2026-11-16', '09:00', '17:00', 150, 0, 0, 0,
    'APPROVED', 'Approved', 'Admin Office', now
  );
  insertBooking.run(
    hallsByName['Conference Room'], 'Faculty Council Meeting', 'Admin Team',
    '2026-11-18', '11:00', '13:00', 40, 1, 0, 0,
    'PENDING_FACULTY', 'Pending Approval', null, now
  );
  insertBooking.run(
    hallsByName['Boat Club / Lawn'], 'Alumni Meet Prep', 'Student Council',
    '2026-11-24', '12:00', '15:00', 200, 0, 1, 1,
    'PENDING_FACULTY', 'Pending Approval', null, now
  );
}

// Helper: Convert "HH:MM" to minutes since midnight
function toMinutes(timeStr) {
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return null;
  const [hh, mm] = timeStr.split(':').map(Number);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

// Helper: Check if two time intervals [s1, e1) and [s2, e2) overlap
function timesOverlap(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

// Helper: Find conflicting active bookings (Approved or Pending Approval)
function findConflictingBookings(hallId, bookingDate, startTime, endTime) {
  const reqStart = toMinutes(startTime);
  const reqEnd = toMinutes(endTime);
  if (reqStart === null || reqEnd === null || reqEnd <= reqStart) {
    return { invalidRange: true, conflicts: [] };
  }

  const rows = db.prepare(`
    SELECT id, event_name, organizer_name, start_time, end_time, status, approval_stage
    FROM bookings
    WHERE hall_id = ?
      AND booking_date = ?
      AND status != 'Rejected'
  `).all(hallId, bookingDate);

  const conflicts = rows.filter((b) => {
    const bStart = toMinutes(b.start_time);
    const bEnd = toMinutes(b.end_time);
    return bStart !== null && bEnd !== null && timesOverlap(reqStart, reqEnd, bStart, bEnd);
  });

  return { invalidRange: false, conflicts };
}

// Session token store in memory (backed by SQLite access logs)
const activeAdminSessions = new Map();

function requireAdminSession(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const session = activeAdminSessions.get(token);

  if (!session) {
    return res.status(401).json({ error: 'Unauthorized. Please authenticate with Admin credentials first.' });
  }
  req.adminSession = session;
  next();
}

// ---------------- ROUTES ----------------

// 1. Get all halls
app.get('/api/halls', (req, res) => {
  const halls = db.prepare('SELECT * FROM halls ORDER BY id ASC').all();
  res.json({ halls });
});

// 2. Recommend & filter halls based on event requirements
app.post('/api/halls/recommend', (req, res) => {
  const {
    date = '',
    startTime = '',
    endTime = '',
    crowdSize = 0,
    needsProjector = false,
    needsMics = false,
    needsStageLights = false
  } = req.body || {};

  const minCapacity = Number(crowdSize) || 0;
  const reqProj = Boolean(needsProjector);
  const reqMics = Boolean(needsMics);
  const reqLights = Boolean(needsStageLights);

  const allHalls = db.prepare('SELECT * FROM halls ORDER BY capacity ASC').all();

  const evaluated = allHalls.map((hall) => {
    let score = 0;
    const reasons = [];

    // Capacity match
    if (minCapacity > 0) {
      if (hall.capacity >= minCapacity) {
        score += 40;
        // Prefer closest fit without massive waste
        const wasteRatio = (hall.capacity - minCapacity) / Math.max(minCapacity, 1);
        score += Math.max(0, 20 - Math.min(20, wasteRatio * 10));
        reasons.push(`Fits ${minCapacity} crowd (${hall.capacity} capacity)`);
      } else {
        score -= 30;
        reasons.push(`Below crowd size (${hall.capacity}/${minCapacity})`);
      }
    } else {
      score += 20;
    }

    // Equipment match
    let matchedEquip = 0;
    let totalRequested = 0;
    if (reqProj) {
      totalRequested++;
      if (hall.has_projector) matchedEquip++;
    }
    if (reqMics) {
      totalRequested++;
      if (hall.has_mics) matchedEquip++;
    }
    if (reqLights) {
      totalRequested++;
      if (hall.has_stage_lights) matchedEquip++;
    }

    if (totalRequested > 0) {
      score += matchedEquip * 15;
      if (matchedEquip === totalRequested) {
        reasons.push('All requested equipment available');
      } else {
        reasons.push(`${matchedEquip}/${totalRequested} requested facilities available`);
      }
    }

    // Conflict check if date + startTime + endTime are provided
    let hasConflict = false;
    let conflicts = [];
    if (date && startTime && endTime) {
      const check = findConflictingBookings(hall.id, date, startTime, endTime);
      if (!check.invalidRange && check.conflicts.length > 0) {
        hasConflict = true;
        conflicts = check.conflicts;
        score -= 50;
      }
    }

    const meetsHardCriteria =
      hall.capacity >= minCapacity &&
      (!reqProj || hall.has_projector === 1) &&
      (!reqMics || hall.has_mics === 1) &&
      (!reqLights || hall.has_stage_lights === 1);

    return {
      ...hall,
      score: Math.round(score),
      meetsHardCriteria,
      hasConflict,
      conflicts,
      availabilityLabel: hasConflict ? 'Booked / Conflict' : 'Available',
      matchSummary: reasons.join(' · ') || hall.facilities_summary
    };
  });

  // Sort: Available + meets criteria first, then by score descending
  evaluated.sort((a, b) => {
    if (a.meetsHardCriteria !== b.meetsHardCriteria) {
      return b.meetsHardCriteria - a.meetsHardCriteria;
    }
    if (a.hasConflict !== b.hasConflict) {
      return a.hasConflict - b.hasConflict;
    }
    return b.score - a.score;
  });

  res.json({ halls: evaluated });
});

// 3. Create a booking request with server-side collision check
app.post('/api/bookings', (req, res) => {
  const {
    hallId,
    eventName,
    organizerName,
    bookingDate,
    startTime,
    endTime,
    crowdSize,
    needsProjector = false,
    needsMics = false,
    needsStageLights = false
  } = req.body || {};

  if (!hallId || !eventName || !bookingDate || !startTime || !endTime) {
    return res.status(400).json({ error: 'Hall, Event Name, Date, Start Time, and End Time are required.' });
  }

  const hall = db.prepare('SELECT * FROM halls WHERE id = ?').get(Number(hallId));
  if (!hall) {
    return res.status(404).json({ error: 'Selected hall does not exist.' });
  }

  const collisionResult = findConflictingBookings(Number(hallId), bookingDate, startTime, endTime);
  if (collisionResult.invalidRange) {
    return res.status(400).json({ error: 'Invalid time range. End Time must be later than Start Time.' });
  }

  if (collisionResult.conflicts.length > 0) {
    return res.status(409).json({
      error: `Time-slot collision detected for ${hall.name} on ${bookingDate} (${startTime} - ${endTime}).`,
      conflicts: collisionResult.conflicts
    });
  }

  const parsedCrowd = Math.max(1, Number(crowdSize) || 1);
  const info = db.prepare(`
    INSERT INTO bookings (
      hall_id, event_name, organizer_name, booking_date, start_time, end_time,
      crowd_size, needs_projector, needs_mics, needs_stage_lights,
      approval_stage, status, reviewed_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_FACULTY', 'Pending Approval', null, ?)
  `).run(
    hall.id,
    String(eventName).trim(),
    String(organizerName || 'Student Organizer').trim(),
    bookingDate,
    startTime,
    endTime,
    parsedCrowd,
    needsProjector ? 1 : 0,
    needsMics ? 1 : 0,
    needsStageLights ? 1 : 0,
    new Date().toISOString()
  );

  const created = db.prepare(`
    SELECT b.*, h.name AS hall_name, h.capacity AS hall_capacity, h.facilities_summary
    FROM bookings b
    JOIN halls h ON b.hall_id = h.id
    WHERE b.id = ?
  `).get(info.lastInsertRowid);

  res.status(201).json({
    message: 'Booking request submitted! Entered Student → Faculty → Admin approval workflow.',
    booking: created
  });
});

// 4. Live Schedule endpoint (filterable by date and optional hallId)
app.get('/api/schedule', (req, res) => {
  const { date = '2026-11-16', hallId = 'all' } = req.query;

  const hallsQuery = hallId && hallId !== 'all'
    ? db.prepare('SELECT * FROM halls WHERE id = ? ORDER BY id ASC').all(Number(hallId))
    : db.prepare('SELECT * FROM halls ORDER BY id ASC').all();

  const bookingsForDate = db.prepare(`
    SELECT b.*, h.name AS hall_name
    FROM bookings b
    JOIN halls h ON b.hall_id = h.id
    WHERE b.booking_date = ?
      AND b.status != 'Rejected'
    ORDER BY b.start_time ASC
  `).all(date);

  const schedule = hallsQuery.map((hall) => {
    const slots = bookingsForDate.filter((b) => b.hall_id === hall.id);
    return {
      hall,
      slots
    };
  });

  res.json({ date, schedule });
});

// 5. Admin Login (requires Name, Role [Student/Faculty/Volunteers], and Password)
app.post('/api/admin/login', (req, res) => {
  const { name, role, password } = req.body || {};
  const validRoles = ['Student', 'Faculty', 'Volunteers'];

  const cleanName = String(name || '').trim();
  const cleanRole = String(role || '').trim();
  const cleanPass = String(password || '');

  if (!cleanName) {
    return res.status(400).json({ error: 'Admin Name is required.' });
  }
  if (!validRoles.includes(cleanRole)) {
    return res.status(400).json({ error: 'Please select a valid role: Student, Faculty, or Volunteers.' });
  }
  if (!cleanPass) {
    return res.status(400).json({ error: 'Admin Password is required.' });
  }

  const config = db.prepare('SELECT * FROM admin_config WHERE id = 1').get();
  if (hashPassword(cleanPass) !== config.password_hash) {
    return res.status(401).json({ error: 'Invalid admin password.' });
  }

  const token = crypto.randomBytes(24).toString('hex');
  const sessionData = {
    token,
    name: cleanName,
    role: cleanRole,
    loggedInAt: new Date().toISOString()
  };
  activeAdminSessions.set(token, sessionData);

  db.prepare(`
    UPDATE admin_config SET last_admin_name = ?, last_admin_role = ? WHERE id = 1
  `).run(cleanName, cleanRole);

  db.prepare(`
    INSERT INTO admin_access_logs (actor_name, actor_role, action, accessed_at)
    VALUES (?, ?, 'ADMIN_LOGIN', ?)
  `).run(cleanName, cleanRole, new Date().toISOString());

  res.json({
    token,
    admin: {
      name: cleanName,
      role: cleanRole,
      loggedInAt: sessionData.loggedInAt
    }
  });
});

// 6. Change Admin Access (requires active session + current password verification, updates password & access info)
app.post('/api/admin/change-access', requireAdminSession, (req, res) => {
  const { name, role, currentPassword, newPassword } = req.body || {};
  const validRoles = ['Student', 'Faculty', 'Volunteers'];

  const cleanName = String(name || req.adminSession.name).trim();
  const cleanRole = String(role || req.adminSession.role).trim();
  const cleanCurrent = String(currentPassword || '');
  const cleanNew = String(newPassword || '').trim();

  if (!cleanName) {
    return res.status(400).json({ error: 'Name cannot be empty.' });
  }
  if (!validRoles.includes(cleanRole)) {
    return res.status(400).json({ error: 'Role must be Student, Faculty, or Volunteers.' });
  }
  if (!cleanCurrent) {
    return res.status(400).json({ error: 'Current password is required to save access changes.' });
  }

  const config = db.prepare('SELECT * FROM admin_config WHERE id = 1').get();
  if (hashPassword(cleanCurrent) !== config.password_hash) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }

  if (cleanNew && cleanNew.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
  }

  const nextHash = cleanNew ? hashPassword(cleanNew) : config.password_hash;

  db.prepare(`
    UPDATE admin_config
    SET password_hash = ?, last_admin_name = ?, last_admin_role = ?
    WHERE id = 1
  `).run(nextHash, cleanName, cleanRole);

  req.adminSession.name = cleanName;
  req.adminSession.role = cleanRole;

  db.prepare(`
    INSERT INTO admin_access_logs (actor_name, actor_role, action, accessed_at)
    VALUES (?, ?, ?, ?)
  `).run(
    cleanName,
    cleanRole,
    cleanNew ? 'CHANGED_ACCESS_AND_PASSWORD' : 'UPDATED_ACCESS_PROFILE',
    new Date().toISOString()
  );

  res.json({
    message: cleanNew
      ? 'Admin access profile and password updated successfully.'
      : 'Admin access profile updated successfully.',
    admin: {
      name: cleanName,
      role: cleanRole
    }
  });
});

// 7. Get bookings for Admin Approval Dashboard
app.get('/api/admin/bookings', requireAdminSession, (req, res) => {
  const { statusFilter = 'ALL' } = req.query;

  let query = `
    SELECT b.*, h.name AS hall_name, h.capacity AS hall_capacity, h.facilities_summary
    FROM bookings b
    JOIN halls h ON b.hall_id = h.id
  `;
  const params = [];

  if (statusFilter === 'PENDING') {
    query += ` WHERE b.status = 'Pending Approval'`;
  } else if (statusFilter === 'APPROVED') {
    query += ` WHERE b.status = 'Approved'`;
  } else if (statusFilter === 'REJECTED') {
    query += ` WHERE b.status = 'Rejected'`;
  }

  query += ` ORDER BY b.id DESC`;

  const bookings = db.prepare(query).all(...params);
  const pendingCount = db.prepare(`SELECT COUNT(*) AS cnt FROM bookings WHERE status = 'Pending Approval'`).get().cnt;
  const recentLogs = db.prepare(`SELECT * FROM admin_access_logs ORDER BY id DESC LIMIT 10`).all();

  res.json({ bookings, pendingCount, recentLogs });
});

// 8. Approve / Reject booking along Student -> Faculty -> Admin chain
app.post('/api/admin/bookings/:id/decision', requireAdminSession, (req, res) => {
  const bookingId = Number(req.params.id);
  const { decision } = req.body || {}; // 'APPROVE' | 'REJECT'

  if (!['APPROVE', 'REJECT'].includes(decision)) {
    return res.status(400).json({ error: 'Decision must be APPROVE or REJECT.' });
  }

  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId);
  if (!booking) {
    return res.status(404).json({ error: 'Booking not found.' });
  }

  const reviewerTag = `${req.adminSession.name} (${req.adminSession.role})`;

  if (decision === 'REJECT') {
    db.prepare(`
      UPDATE bookings
      SET approval_stage = 'REJECTED', status = 'Rejected', reviewed_by = ?
      WHERE id = ?
    `).run(reviewerTag, bookingId);

    return res.json({ message: `Booking "${booking.event_name}" rejected by ${reviewerTag}.` });
  }

  // Decision === 'APPROVE': Advance Student -> Faculty -> Admin
  if (booking.approval_stage === 'PENDING_FACULTY') {
    db.prepare(`
      UPDATE bookings
      SET approval_stage = 'PENDING_ADMIN', status = 'Pending Approval', reviewed_by = ?
      WHERE id = ?
    `).run(reviewerTag, bookingId);

    return res.json({
      message: `Faculty step approved by ${reviewerTag}. Forwarded to Admin for final approval.`
    });
  }

  if (booking.approval_stage === 'PENDING_ADMIN') {
    // Re-check collision right before final approval
    const collision = findConflictingBookings(
      booking.hall_id,
      booking.booking_date,
      booking.start_time,
      booking.end_time
    ).conflicts.filter((c) => c.id !== booking.id);

    if (collision.length > 0) {
      return res.status(409).json({
        error: 'Cannot approve: another booking now conflicts with this time slot.'
      });
    }

    db.prepare(`
      UPDATE bookings
      SET approval_stage = 'APPROVED', status = 'Approved', reviewed_by = ?
      WHERE id = ?
    `).run(reviewerTag, bookingId);

    return res.json({
      message: `Final Admin approval completed by ${reviewerTag}. Slot is now Approved!`
    });
  }

  return res.status(400).json({ error: `Booking is already in state: ${booking.status}.` });
});

app.listen(PORT, () => {
  console.log(`VenueMatrix server running at http://localhost:${PORT}`);
});
