const mongoose = require('mongoose');
const Budget = require('../models/Budget');
const Transaction = require('../models/Transaction');
const Category = require('../models/Category');

exports.list = async (req, res, next) => {
  try {
    const month = String(req.query.month || '');
    if (!/^\\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({message:'Select a valid month.'});
    const budgets = await Budget.find({month}).populate('categoryId','name color icon').lean();
    const totals = await Transaction.aggregate([
      {$match:{type:'expense',transactionDate:{$gte:`${month}-01`,$lte:`${month}-31`}}},
      {$group:{_id:'$categoryId',spent:{$sum:'$amount'}}}
    ]);
    const spentByCategory = new Map(totals.map(t=>[String(t._id),t.spent]));
    const overallSpent = totals.reduce((s,t)=>s+t.spent,0);
    res.json(budgets.map(b=>({...b,spent:b.categoryId? (spentByCategory.get(String(b.categoryId._id))||0):overallSpent})));
  } catch(e){next(e);}
};
exports.save = async (req,res,next) => {
  try {
    const amount=Number(req.body.amount), month=String(req.body.month||''), categoryId=req.body.categoryId||null;
    if(!Number.isFinite(amount)||amount<=0) return res.status(400).json({message:'Enter a budget amount greater than zero.'});
    if(!/^\\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({message:'Select a valid month.'});
    if(categoryId && !mongoose.isValidObjectId(categoryId)) return res.status(400).json({message:'Invalid category.'});
    if(categoryId && !(await Category.findOne({_id:categoryId,type:'expense',isActive:true}))) return res.status(400).json({message:'Choose a valid expense category.'});
    const filter={month,categoryId:categoryId||null};
    const doc=await Budget.findOneAndUpdate(filter,{amount,month,categoryId:categoryId||null,name:String(req.body.name||'').trim().slice(0,80)},{upsert:true,new:true,setDefaultsOnInsert:true}).populate('categoryId','name color icon');
    res.json(doc);
  } catch(e){ if(e.code===11000)return res.status(409).json({message:'A budget already exists for this month and category.'}); next(e);}
};
exports.remove=async(req,res,next)=>{
 try{if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'Invalid budget ID.'});const doc=await Budget.findByIdAndDelete(req.params.id);if(!doc)return res.status(404).json({message:'Budget not found.'});res.json({ok:true});}catch(e){next(e);}
};
