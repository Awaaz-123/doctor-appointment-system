const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const DATA_FILE = path.join(__dirname, 'appointments.json');

// Default structure stored on disk: { appointments: [], unavailableDates: [] }
function readData() {
  try {
    const txt = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(txt || '{"appointments":[],"unavailableDates":[]}');
  } catch (e) {
    return { appointments: [], unavailableDates: [] };
  }
}
function writeData(obj) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(obj, null, 2), 'utf8');
}

// Ensure file exists
if (!fs.existsSync(DATA_FILE)) writeData({ appointments: [], unavailableDates: [] });

// ---------- API ----------

// POST /api/book
// Body: { name, phone, email, doctor, date, time, message }
// Returns { success: true, token, appointment } or { success: false, error }
app.post('/api/book', (req, res) => {
  const { name, phone, email, doctor, date, time, message } = req.body;
  if (!name || !phone || !email || !doctor || !date || !time) {
    return res.status(400).json({ success: false, error: 'Missing required fields' });
  }

  const data = readData();

  // block if date is unavailable
  if (data.unavailableDates.includes(date)) {
    return res.json({ success: false, error: 'Doctor not available on this date' });
  }

  // compute token (per date + doctor)
  const sameDay = data.appointments.filter(a => a.date === date && a.doctor === doctor);
  const token = sameDay.length + 1;

  const appointment = {
    id: Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(),
    name, phone, email, doctor, date, time, message: message || '',
    token, createdAt: new Date().toISOString()
  };

  data.appointments.push(appointment);
  writeData(data);

  res.json({ success: true, token, appointment });
});

// GET /api/appointments?date=YYYY-MM-DD&doctor=Name
// returns array of appointments (possibly empty)
app.get('/api/appointments', (req, res) => {
  const { date, doctor } = req.query;
  const data = readData();
  let list = data.appointments;
  if (date) list = list.filter(a => a.date === date);
  if (doctor) list = list.filter(a => a.doctor === doctor);
  list.sort((a,b) => a.token - b.token);
  res.json(list);
});

// POST /api/cancel_all
// Body: { date, doctor }
// cancels appointments for that doctor on that date and returns { success, cancelledCount, cancelled }
app.post('/api/cancel_all', (req, res) => {
  const { date, doctor } = req.body;
  if (!date || !doctor) return res.status(400).json({ success: false, error: 'date and doctor required' });
  const data = readData();
  const cancelled = data.appointments.filter(a => a.date === date && a.doctor === doctor);
  data.appointments = data.appointments.filter(a => !(a.date === date && a.doctor === doctor));
  writeData(data);
  // Note: place to integrate SMS/email later
  res.json({ success: true, cancelledCount: cancelled.length, cancelled });
});

// GET /api/unavailable
// returns array of yyyy-mm-dd strings
app.get('/api/unavailable', (req, res) => {
  const data = readData();
  res.json(data.unavailableDates || []);
});

// POST /api/unavailable
// Body: { date }  -> adds date to unavailableDates (idempotent)
app.post('/api/unavailable', (req, res) => {
  const { date } = req.body;
  if (!date) return res.status(400).json({ success: false, error: 'date required' });
  const data = readData();
  if (!data.unavailableDates.includes(date)) {
    data.unavailableDates.push(date);
    writeData(data);
  }
  res.json({ success: true, unavailableDates: data.unavailableDates });
});

// Optional: DELETE /api/unavailable?date=YYYY-MM-DD  -> remove a blocked date
app.delete('/api/unavailable', (req, res) => {
  const date = req.query.date;
  if (!date) return res.status(400).json({ success: false, error: 'date query required' });
  const data = readData();
  data.unavailableDates = data.unavailableDates.filter(d => d !== date);
  writeData(data);
  res.json({ success: true, unavailableDates: data.unavailableDates });
});

// Health
app.get('/health', (req, res) => res.send('OK'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
