const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const Category = require('../models/Category');

function badRequest(message) { const e = new Error(message); e.status = 400; return e; }
function validateDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) throw badRequest('Choose a valid transaction date.');
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) throw badRequest('Choose a valid transaction date.');
}
async function payload(body) {
  const type = body.type;
  const amount = Number(body.amount);
  if (!['expense', 'income'].includes(type)) throw badRequest('Transaction type is invalid.');
  if (!Number.isFinite(amount) || amount <= 0) throw badRequest('Enter an amount greater than zero.');
  validateDate(body.transactionDate);
  if (!mongoose.isValidObjectId(body.categoryId)) throw badRequest('Choose a category.');
  const category = await Category.findOne({ _id: body.categoryId, type, isActive: true });
  if (!category) throw badRequest('The selected category does not match the transaction type.');
  const methods = ['upi', 'cash', 'debit_card', 'credit_card', 'bank_transfer', 'other'];
  const method = methods.includes(body.paymentMethod) ? body.paymentMethod : 'upi';
  return {
    type, amount, currency: 'INR', categoryId: category._id,
    merchant: String(body.merchant || '').trim().slice(0, 100),
    description: String(body.description || '').trim().slice(0, 500),
    transactionDate: body.transactionDate,
    payment: { method, accountName: String(body.accountName || '').trim().slice(0, 100), referenceNumber: String(body.referenceNumber || '').trim().slice(0, 100) },
    inputMethod: body.inputMethod === 'voice' ? 'voice' : 'manual',
    rawVoiceText: String(body.rawVoiceText || '').slice(0, 500)
  };
}

exports.list = async (req, res, next) => {
  try {
    const { month, type, categoryId, search } = req.query;
    const filter = {};
    if (month && /^\d{4}-\d{2}$/.test(month)) { filter.transactionDate = { $gte: `${month}-01`, $lte: `${month}-31` }; }
    if (['expense', 'income'].includes(type)) filter.type = type;
    if (categoryId && mongoose.isValidObjectId(categoryId)) filter.categoryId = categoryId;
    if (search) filter.$or = [{ merchant: { $regex: String(search).slice(0, 80), $options: 'i' } }, { description: { $regex: String(search).slice(0, 80), $options: 'i' } }];
    const rows = await Transaction.find(filter).populate('categoryId', 'name icon color').sort({ transactionDate: -1, createdAt: -1 }).limit(1000).lean();
    res.json(rows);
  } catch (e) { next(e); }
};
exports.create = async (req, res, next) => {
  try { const doc = await Transaction.create(await payload(req.body)); res.status(201).json(await doc.populate('categoryId', 'name icon color')); } catch (e) { next(e); }
};
exports.update = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) throw badRequest('Invalid transaction ID.');
    const doc = await Transaction.findByIdAndUpdate(req.params.id, await payload(req.body), { new: true, runValidators: true }).populate('categoryId', 'name icon color');
    if (!doc) return res.status(404).json({ message: 'Transaction not found.' });
    res.json(doc);
  } catch (e) { next(e); }
};
exports.remove = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) throw badRequest('Invalid transaction ID.');
    const doc = await Transaction.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Transaction not found.' });
    res.json({ ok: true });
  } catch (e) { next(e); }
};
