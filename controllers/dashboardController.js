const Transaction = require('../models/Transaction');
const Category = require('../models/Category');

exports.summary = async (req, res, next) => {
  try {
    const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
    const start = `${month}-01`, end = `${month}-31`;
    const match = { transactionDate: { $gte: start, $lte: end } };
    const totals = await Transaction.aggregate([{ $match: match }, { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } }]);
    const expense = totals.find(x => x._id === 'expense')?.total || 0;
    const income = totals.find(x => x._id === 'income')?.total || 0;
    const categoryRows = await Transaction.aggregate([
      { $match: { ...match, type: 'expense' } },
      { $group: { _id: '$categoryId', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } }
    ]);
    const ids = categoryRows.map(x => x._id);
    const cats = await Category.find({ _id: { $in: ids } }).select('name color icon').lean();
    const catMap = new Map(cats.map(c => [String(c._id), c]));
    const categories = categoryRows.map(x => ({ name: catMap.get(String(x._id))?.name || 'Other', color: catMap.get(String(x._id))?.color || '#8b5cf6', total: x.total }));
    const daily = await Transaction.aggregate([
      { $match: { ...match, type: 'expense' } },
      { $group: { _id: '$transactionDate', total: { $sum: '$amount' } } }, { $sort: { _id: 1 } }
    ]);
    const recent = await Transaction.find(match).populate('categoryId', 'name icon color').sort({ transactionDate: -1, createdAt: -1 }).limit(6).lean();
    res.json({ month, expense, income, balance: income - expense, categories, daily, recent, count: totals.reduce((n, x) => n + x.count, 0) });
  } catch (e) { next(e); }
};
