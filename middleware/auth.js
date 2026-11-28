function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated) return next();
  if (req.originalUrl.startsWith('/api/')) return res.status(401).json({ message: 'Please sign in again.' });
  return res.redirect('/login');
}
module.exports = { requireAuth };
