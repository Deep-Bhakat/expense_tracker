document.getElementById('loginForm').addEventListener('submit', async e => {
  e.preventDefault(); const form = new FormData(e.currentTarget); const error = document.getElementById('loginError'); error.textContent = '';
  try { const res = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) }); const data = await res.json(); if (!res.ok) throw new Error(data.message || 'Sign in failed'); location.href = '/'; }
  catch (err) { error.textContent = err.message; }
});
