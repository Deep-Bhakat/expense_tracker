const bcrypt = require('bcryptjs');

exports.loginPage = (req, res) => {
  if (req.session.authenticated) return res.redirect('/');
  res.sendFile(require('path').join(__dirname, '../public/login.html'));
};

exports.login = async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const ownerEmail = String(process.env.OWNER_EMAIL || '').trim().toLowerCase();
  const hash = process.env.OWNER_PASSWORD_HASH || '';
  if (!ownerEmail || !hash || email !== ownerEmail || !(await bcrypt.compare(password, hash))) {
    return res.status(401).json({ message: 'Incorrect email or password.' });
  }
  req.session.regenerate(err => {
    if (err) return res.status(500).json({ message: 'Could not start session.' });
    req.session.authenticated = true;
    req.session.save(error => error ? res.status(500).json({ message: 'Could not save session.' }) : res.json({ ok: true }));
  });
};

exports.logout = (req, res) => req.session.destroy(() => {
  res.clearCookie('expense.sid');
  res.json({ ok: true });
});
