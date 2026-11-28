require('dotenv').config();
const mongoose = require('mongoose');
const Category = require('../models/Category');
const categories = [
  ['Food & Dining','expense','utensils','#f97316'], ['Groceries','expense','shopping-basket','#84cc16'],
  ['Transport','expense','car','#38bdf8'], ['Fuel','expense','fuel','#eab308'], ['Shopping','expense','shopping-bag','#a78bfa'],
  ['Rent','expense','house','#f472b6'], ['Bills & Utilities','expense','receipt','#22c55e'], ['Entertainment','expense','clapperboard','#fb7185'],
  ['Health','expense','heart-pulse','#ef4444'], ['Travel','expense','plane','#06b6d4'], ['Education','expense','book-open','#818cf8'],
  ['Personal Care','expense','sparkles','#d946ef'], ['Others','expense','circle-ellipsis','#94a3b8'],
  ['Salary','income','wallet','#22c55e'], ['Freelancing','income','laptop','#14b8a6'], ['Business','income','briefcase-business','#0ea5e9'],
  ['Investments','income','chart-no-axes-combined','#a3e635'], ['Interest','income','landmark','#facc15'], ['Gifts','income','gift','#f472b6'], ['Other Income','income','plus-circle','#94a3b8']
].map(([name,type,icon,color]) => ({ name,type,icon,color,isDefault:true,isActive:true }));
(async () => {
  try { await mongoose.connect(process.env.MONGODB_URI); for (const item of categories) await Category.updateOne({ name: item.name }, { $setOnInsert: item }, { upsert: true }); console.log(`Seeded ${categories.length} categories.`); }
  catch (e) { console.error(e); process.exitCode = 1; }
  finally { await mongoose.disconnect(); }
})();
