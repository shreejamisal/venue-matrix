// 1. HALLS: one object per hall
const halls = [
  { id: 1, name: "Sharad Arena",     seats: 500, projector: true,  mics: true,  stageLights: true  },
  { id: 2, name: "New Seminar Hall", seats: 150, projector: true,  mics: true,  stageLights: true  },
  { id: 3, name: "Old Seminar Hall", seats: 150, projector: true,  mics: true,  stageLights: true  },
  { id: 4, name: "Conference Room",  seats: 40,  projector: true,  mics: true,  stageLights: false },
  { id: 5, name: "Boat Club / Lawn", seats: 200, projector: false, mics: false, stageLights: false }
];

// 2. BOOKINGS: one object per booked time slot
const bookings = [
  { hallId: 1, event: "EDI Project Exhibition",  date: "2026-11-16", start: "09:00", end: "12:00", status: "approved" },
  { hallId: 1, event: "Cultural Club Rehearsal", date: "2026-11-16", start: "16:00", end: "18:00", status: "approved" },
  { hallId: 2, event: "Guest Lecture: AI",       date: "2026-11-16", start: "10:00", end: "12:00", status: "approved" },
  { hallId: 2, event: "Tech Quiz Prelims",       date: "2026-11-16", start: "14:00", end: "16:00", status: "pending" },
  { hallId: 3, event: "Exam Seating",            date: "2026-11-16", start: "09:00", end: "17:00", status: "approved" },
  { hallId: 4, event: "Faculty Council Meeting", date: "2026-11-16", start: "11:00", end: "13:00", status: "pending" },
  { hallId: 5, event: "Alumni Meet Prep",        date: "2026-11-16", start: "12:00", end: "15:00", status: "pending" }
];

// 3. REQUESTS: what the Approvals page shows
const requests = [
  { event: "Tech Quiz Prelims",       by: "AI Club",         hallId: 2, date: "2026-11-20", start: "14:00", end: "16:00", specs: "Projector, 2 Mics, 150 Seats", stage: "faculty" },
  { event: "Faculty Council Meeting", by: "Admin Team",      hallId: 4, date: "2026-11-18", start: "11:00", end: "13:00", specs: "40 Seats, Smart TV",           stage: "faculty" },
  { event: "Alumni Meet Prep",        by: "Student Council", hallId: 5, date: "2026-11-24", start: "12:00", end: "15:00", specs: "Outdoor Setup, 200 Chairs",    stage: "faculty" }
];