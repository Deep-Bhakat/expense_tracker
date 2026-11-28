const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  type: { type: String, enum: ['expense', 'income'], required: true, index: true },
  amount: { type: Number, required: true, min: 0.01 },
  currency: { type: String, default: 'INR', enum: ['INR'] },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  merchant: { type: String, trim: true, default: '' },
  description: { type: String, trim: true, default: '' },
  transactionDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ , index: true },
  payment: {
    method: { type: String, enum: ['upi', 'cash', 'debit_card', 'credit_card', 'bank_transfer', 'other'], default: 'upi' },
    accountName: { type: String, trim: true, default: '' },
    referenceNumber: { type: String, trim: true, default: '' }
  },
  inputMethod: { type: String, enum: ['manual', 'voice'], default: 'manual' },
  rawVoiceText: { type: String, default: '' }
}, { timestamps: true });

transactionSchema.index({ transactionDate: -1, type: 1 });
transactionSchema.index({ categoryId: 1, transactionDate: -1 });
module.exports = mongoose.model('Transaction', transactionSchema);
