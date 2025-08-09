// --- Schedule configuration ---
const schedule = {
  0: [], // Sunday
  1: ['15:00', '15:30', '16:00', '16:30'],
  2: ['17:00', '17:30'],
  3: ['15:00', '15:30', '16:00', '16:30'],
  4: ['17:00', '17:30'],
  5: ['10:00', '11:00', '14:00', '16:00'],
  6: ['15:00', '15:30', '16:00', '16:30']
};

function to12(t) {
  const [h, m] = t.split(':');
  let hh = parseInt(h, 10);
  const ampm = hh >= 12 ? 'PM' : 'AM';
  hh = hh % 12 || 12;
  return `${hh}:${m} ${ampm}`;
}

// DOM
const dateEl = document.getElementById('date');
const timeEl = document.getElementById('time');
const form = document.getElementById('bookingForm');
const result = document.getElementById('result');
const submitBtn = document.getElementById('submitBtn');

let unavailableDates = [];

// Fetch unavailable dates once at load
fetch('/api/unavailable')
  .then(r => r.json())
  .then(d => { unavailableDates = d || []; })
  .catch(() => { unavailableDates = []; });

// When date changes: check unavailable and fill time slots
dateEl.addEventListener('change', () => {
  const selected = dateEl.value;
  // If doctor unavailable this date
  if (unavailableDates.includes(selected)) {
    timeEl.innerHTML = '';
    const opt = document.createElement('option');
    opt.value = '';
    opt.text = 'Doctor is not available on this date';
    timeEl.appendChild(opt);
    timeEl.disabled = true;
    submitBtn.disabled = true;
    return;
  }

  // normal schedule logic
  const d = new Date(selected);
  const day = isNaN(d.getDay()) ? -1 : d.getDay();
  const times = schedule[day] || [];
  timeEl.innerHTML = '';
  if (!times.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.text = 'No available slots';
    timeEl.appendChild(opt);
    timeEl.disabled = true;
    submitBtn.disabled = true;
  } else {
    const opt = document.createElement('option');
    opt.value = '';
    opt.text = '--Choose time--';
    timeEl.appendChild(opt);
    times.forEach(t => {
      const o = document.createElement('option');
      o.value = t;
      o.text = to12(t);
      timeEl.appendChild(o);
    });
    timeEl.disabled = false;
    submitBtn.disabled = false;
  }
});

// Submit booking
form.addEventListener('submit', async (e) => {
  e.preventDefault();

  const data = {
    name: document.getElementById('name').value.trim(),
    phone: document.getElementById('phone').value.trim(),
    email: document.getElementById('email').value.trim(),
    doctor: document.getElementById('doctor').value,
    date: dateEl.value,
    time: timeEl.value,
    message: document.getElementById('message').value.trim()
  };

  if (!data.name || !/^\d{10}$/.test(data.phone) || !data.email || !data.doctor || !data.date || !data.time) {
    alert('Please fill all required fields correctly.');
    return;
  }

  submitBtn.disabled = true;
  try {
    const res = await fetch('/api/book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const json = await res.json();
    if (json.success) {
      result.classList.remove('hidden');
      result.innerHTML = `<h3>Appointment Confirmed</h3>
        <p><strong>Token for ${data.date}:</strong> ${json.token}</p>
        <p class="small">Show this token on arrival.</p>`;
      form.reset();
      timeEl.innerHTML = '<option value="">--Select date first--</option>';
      timeEl.disabled = true;
      // update unavailableDates again (in case doctor changed while user on page)
      fetch('/api/unavailable').then(r => r.json()).then(d => { unavailableDates = d || []; });
    } else {
      alert('Failed to book: ' + (json.error || 'unknown'));
    }
  } catch (err) {
    alert('Network error. Try again.');
  }
  submitBtn.disabled = false;
});
