const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const auth = require('../controllers/authController');
const tx = require('../controllers/transactionController');
const dashboard = require('../controllers/dashboardController');
const exportController = require('../controllers/exportController');
const Category = require('../models/Category');

router.post('/login', auth.login);
router.post('/logout', requireAuth, auth.logout);
router.use(requireAuth);
router.get('/categories', async (req, res, next) => { try { res.json(await Category.find({ isActive: true }).sort({ type: 1, name: 1 }).lean()); } catch (e) { next(e); } });
router.get('/dashboard/summary', dashboard.summary);
router.get('/transactions', tx.list);
router.post('/transactions', tx.create);
router.put('/transactions/:id', tx.update);
router.delete('/transactions/:id', tx.remove);
router.get('/export/monthly', exportController.monthlyExcel);
module.exports = router;
