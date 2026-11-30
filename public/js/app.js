const $ = id => document.getElementById(id);
const state = { categories: [], transactions: [], type: 'expense', trend: null, doughnut: null, editing: null };
const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(n || 0));
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const monthNow = today().slice(0, 7);
$('monthPicker').value = monthNow;
async function api(url, options = {}) {
  const res = await fetch(url, { ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) } });
  if (res.status === 401) { location.href = '/login'; throw new Error('Session expired'); }
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.blob();
  if (!res.ok) throw new Error(data.message || 'Request failed'); return data;
}
function toast(message) { const el = $('toast'); el.textContent = message; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2800); }
function safe(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }
function paymentName(value) { return ({ upi:'UPI', cash:'Cash', debit_card:'Debit card', credit_card:'Credit card', bank_transfer:'Bank transfer', other:'Other' })[value] || value || '—'; }
async function loadCategories() {
  state.categories = await api('/api/categories');
  renderBudgetCategoryOptions();
}
function renderBudgetCategoryOptions() {
  const select = $('budgetCategory');
  if (!select) return;
  const selected = select.value;
  const expenseCategories = state.categories.filter(c => c.type === 'expense');
  select.innerHTML = '<option value="">Overall monthly budget</option>' + expenseCategories.map(c => `<option value="${c._id}">${safe(c.name)}</option>`).join('');
  if (expenseCategories.some(c => String(c._id) === selected)) select.value = selected;
}
function renderCategories(type, selected) {
  const list = state.categories.filter(c => c.type === type);
  $('categoryId').innerHTML = list.map(c => `<option value="${c._id}" ${String(c._id) === String(selected || '') ? 'selected' : ''}>${safe(c.name)}</option>`).join('');
}
async function loadDashboard() {
  const month = $('monthPicker').value || monthNow;
  const data = await api(`/api/dashboard/summary?month=${encodeURIComponent(month)}`);
  $('totalExpenses').textContent = money(data.expense); $('totalIncome').textContent = money(data.income); $('netBalance').textContent = money(data.balance);
  renderTrend(data.daily || []); renderCategoryChart(data.categories || []); renderRecent(data.recent || []);
  await loadTransactions();
  await loadBudgets(month);
}
async function loadBudgets(month) {
  const rows = await api(`/api/budgets?month=${encodeURIComponent(month)}`);
  renderBudgets(rows);
}
function renderBudgets(rows) {
  renderBudgetCategoryOptions();
  $('budgetList').innerHTML = rows.length ? rows.map(b=>{
    const label=b.categoryId?.name || 'Overall monthly budget', pct=b.amount ? b.spent/b.amount*100 : 0, over=b.spent>b.amount;
    return `<div class="budget-item"><div class="budget-item-head"><b>${safe(label)}</b><span>${money(b.spent)} / ${money(b.amount)}</span></div><div class="budget-progress"><span class="${over?'over':''}" style="width:${Math.min(100,pct)}%;background:${safe(b.categoryId?.color||'#8057f5')}"></span></div><div class="budget-item-foot"><span class="${over?'negative':'muted'}">${over?`Over by ${money(b.spent-b.amount)}`:`${money(b.amount-b.spent)} remaining`}</span><span>${Math.round(pct)}%</span><button data-budget-delete="${b._id}" title="Delete budget"><i data-lucide="trash-2"></i></button></div></div>`;
  }).join('') : '<p class="muted">No budgets for this month yet. Set an overall or category budget above.</p>';
  if(window.lucide) lucide.createIcons();
}
$('budgetForm').addEventListener('submit', async e=>{
 e.preventDefault(); const amount=$('budgetAmount').value, categoryId=$('budgetCategory').value, month=$('monthPicker').value||monthNow;
 try{await api('/api/budgets',{method:'POST',body:JSON.stringify({amount,categoryId:categoryId||null,month})});$('budgetAmount').value='';await loadBudgets(month);toast('Budget saved.');}
 catch(err){toast(err.message);}
});
$('budgetList').addEventListener('click',async e=>{const btn=e.target.closest('[data-budget-delete]');if(!btn)return;if(!confirm('Delete this budget?'))return;try{await api(`/api/budgets/${btn.dataset.budgetDelete}`,{method:'DELETE'});await loadBudgets($('monthPicker').value||monthNow);toast('Budget deleted.');}catch(err){toast(err.message);}});
function renderTrend(rows) {
  const ctx = $('trendChart').getContext('2d'); if (state.trend) state.trend.destroy();
  const labels = rows.map(x => Number(x._id.slice(-2))); const values = rows.map(x => x.total);
  state.trend = new Chart(ctx, { type: 'line', data: { labels, datasets: [{ data: values, borderColor: '#9b75ff', backgroundColor: 'rgba(139,92,246,.16)', fill: true, tension: .38, pointRadius: 3, pointBackgroundColor: '#b69aff' }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => money(c.raw) } } }, scales: { x: { grid: { display: false }, ticks: { color: '#9295aa', callback: v => ` ${labels[v] || ''}` } }, y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,.06)' }, ticks: { color: '#9295aa', callback: v => v >= 1000 ? `${v/1000}k` : v } } } } });
}
function renderCategoryChart(rows) {
  const ctx = $('categoryChart').getContext('2d'); if (state.doughnut) state.doughnut.destroy();
  const colors = rows.map(x => x.color || '#8b5cf6');
  state.doughnut = new Chart(ctx, { type: 'doughnut', data: { labels: rows.map(x => x.name), datasets: [{ data: rows.map(x => x.total), backgroundColor: colors, borderWidth: 0, hoverOffset: 5 }] }, options: { cutout: '72%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${c.label}: ${money(c.raw)}` } } } } });
  const total = rows.reduce((s, x) => s + x.total, 0);
  $('categoryLegend').innerHTML = rows.length ? rows.slice(0, 5).map(x => `<div class="legend-row"><span><i style="background:${safe(x.color)}"></i>${safe(x.name)}</span><b>${total ? Math.round(x.total / total * 100) : 0}%</b></div>`).join('') : '<p class="muted">No expense categories yet.</p>';
}
function transactionRow(t) {
  const category = t.categoryId?.name || 'Uncategorised'; const isExpense = t.type === 'expense';
  return `<tr><td><div class="transaction-name"><span class="merchant-icon">${safe((t.merchant || category).slice(0,1).toUpperCase())}</span><span><b>${safe(t.merchant || category)}</b><small>${safe(t.description || category)}</small></span></div></td><td>${safe(category)}</td><td>${safe(t.transactionDate)}</td><td>${safe(paymentName(t.payment?.method))}</td><td class="right amount ${isExpense ? 'negative' : 'positive'}">${isExpense ? '−' : '+'}${money(t.amount)}</td><td class="row-actions"><button data-edit="${t._id}" title="Edit"><i data-lucide="pencil"></i></button><button data-delete="${t._id}" title="Delete"><i data-lucide="trash-2"></i></button></td></tr>`;
}
function renderRecent(rows) { $('transactionRows').innerHTML = rows.length ? rows.map(transactionRow).join('') : '<tr><td colspan="6" class="empty-cell">No transactions this month. Add your first one!</td></tr>'; if (window.lucide) lucide.createIcons(); }
async function loadTransactions() {
  const params = new URLSearchParams({ month: $('monthPicker').value || monthNow }); if ($('typeFilter').value) params.set('type', $('typeFilter').value); if ($('searchInput').value.trim()) params.set('search', $('searchInput').value.trim());
  state.transactions = await api(`/api/transactions?${params}`); $('transactionRows').innerHTML = state.transactions.length ? state.transactions.map(transactionRow).join('') : '<tr><td colspan="6" class="empty-cell">No matching transactions found.</td></tr>';
  $('transactionCount').textContent = `${state.transactions.length} transaction${state.transactions.length === 1 ? '' : 's'}`; if (window.lucide) lucide.createIcons();
}
function openModal(transaction) {
  window.pendingInputMethod = transaction?.inputMethod || 'manual'; window.pendingVoiceText = transaction?.rawVoiceText || '';
  state.editing = transaction?._id || null; $('modalTitle').textContent = transaction ? 'Edit transaction' : 'Add transaction'; $('transactionId').value = state.editing || '';
  state.type = transaction?.type || 'expense'; document.querySelectorAll('.type-toggle button').forEach(b => b.classList.toggle('selected', b.dataset.type === state.type));
  renderCategories(state.type, transaction?.categoryId?._id || transaction?.categoryId);
  $('amount').value = transaction?.amount ?? ''; $('transactionDate').value = transaction?.transactionDate || today(); $('merchant').value = transaction?.merchant || ''; $('description').value = transaction?.description || ''; $('paymentMethod').value = transaction?.payment?.method || 'upi'; $('accountName').value = transaction?.payment?.accountName || ''; $('formError').textContent = '';
  $('transactionModal').hidden = false; $('amount').focus();
}
function closeModal() { $('transactionModal').hidden = true; }
document.querySelectorAll('.type-toggle button').forEach(b => b.addEventListener('click', () => { state.type = b.dataset.type; document.querySelectorAll('.type-toggle button').forEach(x => x.classList.toggle('selected', x === b)); renderCategories(state.type); }));
$('addBtn').addEventListener('click', () => openModal()); $('closeModal').addEventListener('click', closeModal); $('cancelModal').addEventListener('click', closeModal);
$('transactionModal').addEventListener('click', e => { if (e.target === $('transactionModal')) closeModal(); });
$('transactionForm').addEventListener('submit', async e => {
  e.preventDefault(); $('formError').textContent = '';
  const body = { type: state.type, amount: $('amount').value, transactionDate: $('transactionDate').value, categoryId: $('categoryId').value, merchant: $('merchant').value, description: $('description').value, paymentMethod: $('paymentMethod').value, accountName: $('accountName').value, inputMethod: window.pendingInputMethod || 'manual', rawVoiceText: window.pendingVoiceText || '' };
  try { await api(state.editing ? `/api/transactions/${state.editing}` : '/api/transactions', { method: state.editing ? 'PUT' : 'POST', body: JSON.stringify(body) }); window.pendingInputMethod = 'manual'; window.pendingVoiceText = ''; closeModal(); await loadDashboard(); toast('Transaction saved successfully.'); }
  catch (err) { $('formError').textContent = err.message; }
});
$('transactionRows').addEventListener('click', async e => {
  const edit = e.target.closest('[data-edit]'); const del = e.target.closest('[data-delete]');
  if (edit) { const row = state.transactions.find(t => t._id === edit.dataset.edit); if (row) openModal(row); }
  if (del) { if (!confirm('Delete this transaction? This cannot be undone.')) return; try { await api(`/api/transactions/${del.dataset.delete}`, { method: 'DELETE' }); await loadDashboard(); toast('Transaction deleted.'); } catch (err) { toast(err.message); } }
});
$('monthPicker').addEventListener('change', loadDashboard); $('typeFilter').addEventListener('change', loadTransactions);
let searchTimer; $('searchInput').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(loadTransactions, 250); });
$('exportBtn').addEventListener('click', async () => {
  try { const month = $('monthPicker').value; if (!month) return toast('Choose a month first.'); const blob = await api(`/api/export/monthly?month=${encodeURIComponent(month)}`); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `expenses-${month}.xlsx`; a.click(); URL.revokeObjectURL(url); toast('Excel export downloaded.'); }
  catch (err) { toast(err.message); }
});
$('logoutBtn').addEventListener('click', async () => { try { await api('/api/logout', { method: 'POST' }); location.href = '/login'; } catch (e) { location.href = '/login'; } });
$('voiceBtn').addEventListener('click', startVoiceEntry);
function parseVoice(text) {
  const lower = text.toLowerCase(); const amountMatch = lower.match(/(?:₹|rs\.?\s*)?(\d+(?:\.\d{1,2})?)/i); if (!amountMatch) throw new Error('I could not hear an amount. Try “I spent 200 on Zomato”.');
  const amount = Number(amountMatch[1]); let type = /\b(received|earned|salary|income|got paid)\b/.test(lower) ? 'income' : 'expense';
  const phrase = lower.replace(/\b(i|just|spent|paid|for|on|at|the|rupees?|rs\.?|received|earned|salary|income|got|paid)\b/g, ' ').replace(/(?:₹)?\s*\d+(?:\.\d{1,2})?/g, ' ').replace(/\s+/g, ' ').trim();
  const merchant = phrase.replace(/[.,!?]/g, '').trim().slice(0, 100);
  const map = type === 'income' ? [['salary','Salary'],['freelanc','Freelancing'],['business','Business'],['invest','Investments']] : [['food|zomato|swiggy|restaurant|cafe','Food & Dining'],['grocery|groceries|blinkit|zepto','Groceries'],['uber|ola|metro|bus|train|cab','Transport'],['petrol|fuel','Fuel'],['amazon|shopping|flipkart','Shopping'],['rent','Rent'],['electricity|bill|recharge|internet','Bills & Utilities'],['movie|netflix|spotify','Entertainment'],['medicine|doctor|hospital','Health'],['flight|hotel|trip','Travel']];
  let categoryName = type === 'income' ? 'Other Income' : 'Others'; for (const [pattern, name] of map) if (new RegExp(pattern).test(lower)) { categoryName = name; break; }
  const category = state.categories.find(c => c.type === type && c.name === categoryName) || state.categories.find(c => c.type === type);
  return { type, amount, merchant: merchant || '', category, raw: text };
}
function startVoiceEntry() {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return toast('Voice entry needs Chrome or Edge with microphone access.');
  const btn = $('voiceBtn'); btn.classList.add('listening'); btn.querySelector('span').textContent = 'Listening…';
  const recognition = new Recognition(); recognition.lang = 'en-IN'; recognition.interimResults = false; recognition.maxAlternatives = 1;
  recognition.onresult = event => {
    const spoken = event.results[0][0].transcript;
    try { const parsed = parseVoice(spoken); openModal(); window.pendingInputMethod = 'voice'; window.pendingVoiceText = spoken; state.type = parsed.type; document.querySelectorAll('.type-toggle button').forEach(b => b.classList.toggle('selected', b.dataset.type === state.type)); renderCategories(state.type, parsed.category?._id); $('amount').value = parsed.amount; $('merchant').value = parsed.merchant; toast('Review the details and save when ready.'); }
    catch (err) { toast(err.message); }
  };
  recognition.onerror = e => toast(e.error === 'not-allowed' ? 'Allow microphone access in your browser.' : 'Could not capture speech. Please try again.');
  recognition.onend = () => { btn.classList.remove('listening'); btn.querySelector('span').textContent = 'Speak now'; };
  recognition.start();
}
(async function init() { try { if (window.lucide) lucide.createIcons(); const hour = Number(new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(new Date())); document.querySelector('.topbar h1').textContent = hour < 12 ? 'Good morning!' : hour < 17 ? 'Good afternoon!' : 'Good evening!'; await loadCategories(); await loadDashboard(); } catch (e) { toast(e.message); } })();
