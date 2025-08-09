document.addEventListener('DOMContentLoaded', () => {
  const loadBtn = document.getElementById('loadBtn');
  const cancelAllBtn = document.getElementById('cancelAllBtn');
  const bookingsContainer = document.getElementById('bookingsContainer');
  const dateEl = document.getElementById('date');
  const doctorEl = document.getElementById('doctor');

  const unavailDateEl = document.getElementById('unavailDate');
  const addUnavailableBtn = document.getElementById('addUnavailableBtn');
  const unavailableList = document.getElementById('unavailableList');

  async function loadBookings() {
    const date = dateEl.value;
    const doctor = doctorEl.value;
    if (!date) {
      alert('Please select a date first.');
      return;
    }
    try {
      const res = await fetch(`/api/appointments?date=${encodeURIComponent(date)}&doctor=${encodeURIComponent(doctor)}`);
      const data = await res.json();
      if (!data.length) {
        bookingsContainer.innerHTML = '<div class="small">No bookings for this date.</div>';
        return;
      }
      bookingsContainer.innerHTML = data.map(b => `
        <div class="book-row">
          <div class="token">#${b.token}</div>
          <div class="meta"><div><strong>${b.name}</strong> — <span class="small">${b.time}</span></div>
            <div class="small">${b.phone || ''} · ${b.email || ''}</div>
            <div class="small">Notes: ${b.message || '-'}</div>
          </div>
        </div>
      `).join('');
    } catch (err) {
      bookingsContainer.innerHTML = '<div class="small">Error loading bookings.</div>';
    }
  }

  loadBtn.addEventListener('click', loadBookings);

  cancelAllBtn.addEventListener('click', async () => {
    const date = dateEl.value;
    const doctor = doctorEl.value;
    if (!date) {
      alert('Please choose a date first.');
      return;
    }
    if (!confirm('This will cancel ALL appointments for the chosen date. Continue?')) return;
    try {
      const res = await fetch('/api/cancel_all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, doctor })
      });
      const j = await res.json();
      if (j.success) {
        alert(`Cancelled ${j.cancelledCount} appointments.`);
        loadBookings();
      } else {
        alert('Failed to cancel.');
      }
    } catch (err) {
      alert('Network error.');
    }
  });

  // --- Unavailable dates ---
  async function loadUnavailable() {
    try {
      const res = await fetch('/api/unavailable');
      const arr = await res.json();
      unavailableList.innerHTML = arr.length ? arr.map(d => `<li>${d} <button class="remove" data-date="${d}">Remove</button></li>`).join('') : '<li>No unavailable dates set</li>';
      // attach remove handlers
      document.querySelectorAll('#unavailableList button.remove').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const d = e.target.getAttribute('data-date');
          if (!confirm(`Remove ${d} from unavailable dates?`)) return;
          await fetch(`/api/unavailable?date=${encodeURIComponent(d)}`, { method: 'DELETE' });
          loadUnavailable();
        });
      });
    } catch (err) {
      unavailableList.innerHTML = '<li>Error loading unavailable dates</li>';
    }
  }

  addUnavailableBtn.addEventListener('click', async () => {
    const date = unavailDateEl.value;
    if (!date) {
      alert('Please choose a date.');
      return;
    }
    try {
      await fetch('/api/unavailable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date })
      });
      unavailDateEl.value = '';
      loadUnavailable();
    } catch (err) {
      alert('Failed to set unavailable date.');
    }
  });

  // initial
  loadUnavailable();
});
