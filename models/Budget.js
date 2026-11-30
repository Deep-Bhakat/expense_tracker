const mongoose = require('mongoose');
const budgetSchema = new mongoose.Schema({
  amount: { type: Number, required: true, min: 0.01 },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
  month: { type: String, required: true, match: /^\\d{4}-(0[1-9]|1[0-2])$/ },
  name: { type: String, trim: true, maxlength: 80, default: '' }
}, { timestamps: true });
budgetSchema.index({ month: 1, categoryId: 1 }, { unique: true });
module.exports = mongoose.model('Budget', budgetSchema);
