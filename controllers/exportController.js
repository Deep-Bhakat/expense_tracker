const ExcelJS = require('exceljs');
const Transaction = require('../models/Transaction');

exports.monthlyExcel = async (req, res, next) => {
  try {
    const month = String(req.query.month || '');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({ message: 'Select a valid month.' });
    const rows = await Transaction.find({ transactionDate: { $gte: `${month}-01`, $lte: `${month}-31` } }).populate('categoryId', 'name').sort({ transactionDate: 1, createdAt: 1 }).lean();
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Expense Tracker'; workbook.created = new Date();
    const sheet = workbook.addWorksheet('Transactions', { views: [{ state: 'frozen', ySplit: 1 }] });
    sheet.columns = [
      { header: 'Date', key: 'date', width: 14 }, { header: 'Type', key: 'type', width: 12 },
      { header: 'Category', key: 'category', width: 22 }, { header: 'Merchant', key: 'merchant', width: 24 },
      { header: 'Description', key: 'description', width: 32 }, { header: 'Amount (INR)', key: 'amount', width: 16 },
      { header: 'Payment Method', key: 'payment', width: 20 }, { header: 'Account', key: 'account', width: 20 },
      { header: 'Entry Method', key: 'entry', width: 14 }
    ];
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF35236F' } };
    rows.forEach(t => sheet.addRow({ date: t.transactionDate, type: t.type, category: t.categoryId?.name || '', merchant: t.merchant, description: t.description, amount: t.amount, payment: t.payment?.method || '', account: t.payment?.accountName || '', entry: t.inputMethod || 'manual' }));
    sheet.getColumn('amount').numFmt = '₹#,##0.00';
    const summary = workbook.addWorksheet('Monthly Summary');
    const expenses = rows.filter(x => x.type === 'expense').reduce((s, x) => s + x.amount, 0);
    const income = rows.filter(x => x.type === 'income').reduce((s, x) => s + x.amount, 0);
    summary.addRows([['Month', month], ['Total Expenses (INR)', expenses], ['Total Income (INR)', income], ['Net (INR)', income - expenses], ['Transactions', rows.length]]);
    summary.getColumn(1).width = 28; summary.getColumn(2).width = 22;
    summary.getRow(1).font = { bold: true };
    const filename = `expenses-${month}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    await workbook.xlsx.write(res); res.end();
  } catch (e) { next(e); }
};
