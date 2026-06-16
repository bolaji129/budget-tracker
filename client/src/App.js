import { useState, useEffect, useCallback } from "react";
import { api } from "./api";

const CATEGORIES = [
  { id: "housing", label: "Housing", icon: "🏠", color: "#6366f1" },
  { id: "food", label: "Food & Dining", icon: "🍔", color: "#f59e0b" },
  { id: "transport", label: "Transport", icon: "🚗", color: "#10b981" },
  { id: "subscriptions", label: "Subscriptions", icon: "📱", color: "#8b5cf6" },
  { id: "health", label: "Health", icon: "💊", color: "#ef4444" },
  { id: "entertainment", label: "Entertainment", icon: "🎮", color: "#ec4899" },
  { id: "shopping", label: "Shopping", icon: "🛍️", color: "#f97316" },
  { id: "savings", label: "Savings", icon: "💰", color: "#14b8a6" },
  { id: "education", label: "Education", icon: "📚", color: "#3b82f6" },
  { id: "other", label: "Other", icon: "📦", color: "#6b7280" },
];

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const now = new Date();
const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;

const fmt = (n) => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:0,maximumFractionDigits:0}).format(n||0);
const fmtFull = (n) => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n||0);

function Bar({ pct, color }) {
  const capped = Math.min(pct, 100);
  const over = pct > 100;
  return (
    <div style={{background:"#1e2030",borderRadius:999,height:6,overflow:"hidden"}}>
      <div style={{width:`${capped}%`,height:"100%",background:over?"#ef4444":color,borderRadius:999,transition:"width .4s"}} />
    </div>
  );
}

function Modal({ open, onClose, children }) {
  if (!open) return null;
  return (
    <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.65)",zIndex:50,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
      <div onClick={e=>e.stopPropagation()} style={{background:"#1a1d2e",border:"1px solid #2d3148",borderRadius:16,padding:24,width:"100%",maxWidth:440,maxHeight:"90vh",overflowY:"auto"}}>
        {children}
      </div>
    </div>
  );
}

function Spinner() {
  return <div style={{display:"flex",justifyContent:"center",padding:40,color:"#555870",fontSize:13}}>Loading…</div>;
}

export default function App() {
  const [tab, setTab] = useState("overview");
  const [monthKey, setMonthKey] = useState(currentMonthKey);
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState({});
  const [income, setIncome] = useState(0);
  const [analytics, setAnalytics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  const [txModal, setTxModal] = useState(false);
  const [budgetModal, setBudgetModal] = useState(false);
  const [incomeModal, setIncomeModal] = useState(false);
  const [editTx, setEditTx] = useState(null);

  const [form, setForm] = useState({amount:"",category:"food",note:"",date:now.toISOString().slice(0,10),type:"expense"});
  const [budgetForm, setBudgetForm] = useState({});
  const [incomeForm, setIncomeForm] = useState({amount:""});
  const [saving, setSaving] = useState(false);

  // ── Load data when month changes ──────────────────────────────────────────
  const loadMonth = useCallback(async (mk) => {
    setLoading(true);
    try {
      const [txs, bud, inc, analyt] = await Promise.all([
        api.getTransactions(mk),
        api.getBudgets(mk),
        api.getIncome(mk),
        api.getAnalytics(),
      ]);
      setTransactions(txs);
      setBudgets(bud);
      setIncome(inc.amount);
      setAnalytics(analyt);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadMonth(monthKey); }, [monthKey, loadMonth]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const spendByCategory = {};
  transactions.filter(t => t.type === "expense").forEach(t => {
    spendByCategory[t.category] = (spendByCategory[t.category] || 0) + parseFloat(t.amount);
  });
  const totalSpent = Object.values(spendByCategory).reduce((a,b)=>a+b,0);
  const totalSaved = income - totalSpent;
  const savePct = income > 0 ? Math.round((totalSaved/income)*100) : 0;

  const [y, m] = monthKey.split("-").map(Number);
  const monthLabel = `${MONTHS[m-1]} ${y}`;
  const isCurrentMonth = monthKey === currentMonthKey;

  function changeMonth(dir) {
    const d = new Date(y, m-1+dir, 1);
    setMonthKey(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`);
  }

  // ── Handlers ──────────────────────────────────────────────────────────────
  function openAddTx() {
    setEditTx(null);
    setForm({amount:"",category:"food",note:"",date:now.toISOString().slice(0,10),type:"expense"});
    setTxModal(true);
  }
  function openEditTx(tx) {
    setEditTx(tx);
    setForm({amount:String(tx.amount),category:tx.category,note:tx.note||"",date:tx.date.slice(0,10),type:tx.type});
    setTxModal(true);
  }

  async function saveTx() {
    if (!form.amount || isNaN(Number(form.amount)) || Number(form.amount)<=0) return;
    setSaving(true);
    try {
      if (editTx) {
        const updated = await api.updateTransaction(editTx.id, {...form, amount:parseFloat(form.amount)});
        setTransactions(ts => ts.map(t => t.id===editTx.id ? updated : t));
      } else {
        const created = await api.addTransaction({...form, amount:parseFloat(form.amount)});
        setTransactions(ts => [created, ...ts]);
      }
      setTxModal(false);
    } catch(e) { alert("Error saving: " + e.message); }
    setSaving(false);
  }

  async function deleteTx(id) {
    setSaving(true);
    try {
      await api.deleteTransaction(id);
      setTransactions(ts => ts.filter(t=>t.id!==id));
      setTxModal(false);
    } catch(e) { alert("Error deleting: " + e.message); }
    setSaving(false);
  }

  function openBudgetModal() {
    const obj = {};
    CATEGORIES.forEach(c => { obj[c.id] = budgets[c.id] ? String(budgets[c.id]) : ""; });
    setBudgetForm(obj);
    setBudgetModal(true);
  }

  async function saveBudgetsHandler() {
    setSaving(true);
    const cleaned = {};
    Object.entries(budgetForm).forEach(([k,v]) => { cleaned[k] = v && !isNaN(Number(v)) ? parseFloat(v) : 0; });
    try {
      await api.saveBudgets(monthKey, cleaned);
      const fresh = {};
      Object.entries(cleaned).forEach(([k,v]) => { if(v>0) fresh[k]=v; });
      setBudgets(fresh);
      setBudgetModal(false);
    } catch(e) { alert("Error: " + e.message); }
    setSaving(false);
  }

  async function saveIncomeHandler() {
    if (!incomeForm.amount || isNaN(Number(incomeForm.amount))) return;
    setSaving(true);
    try {
      await api.saveIncome(monthKey, parseFloat(incomeForm.amount));
      setIncome(parseFloat(incomeForm.amount));
      setIncomeModal(false);
    } catch(e) { alert("Error: " + e.message); }
    setSaving(false);
  }

  // ── Last 6 months for chart ───────────────────────────────────────────────
  const last6 = Array.from({length:6},(_,i)=>{
    const d = new Date(now.getFullYear(), now.getMonth()-(5-i), 1);
    const k = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
    const match = analytics.find(a=>a.month_key===k);
    return { label: MONTHS[d.getMonth()], spent: parseFloat(match?.spent||0), income: parseFloat(match?.income||0), key: k };
  });
  const maxChart = Math.max(...last6.map(m=>Math.max(m.spent,m.income)),1);

  const displayTxs = (filter==="all" ? transactions : transactions.filter(t=>t.category===filter))
    .sort((a,b)=>new Date(b.date)-new Date(a.date));

  const s = {
    app: {minHeight:"100vh",background:"#0f1120",color:"#e2e4f0",fontFamily:"'Inter',sans-serif",maxWidth:480,margin:"0 auto",paddingBottom:80},
    card: {background:"#1a1d2e",border:"1px solid #2d3148",borderRadius:16,padding:"16px 18px",marginBottom:12},
    pill: (active) => ({padding:"6px 14px",borderRadius:999,fontSize:13,fontWeight:600,cursor:"pointer",border:"none",background:active?"#6366f1":"#1e2130",color:active?"#fff":"#8889a8",transition:"all .2s",whiteSpace:"nowrap"}),
    input: {width:"100%",background:"#0f1120",border:"1px solid #2d3148",borderRadius:10,padding:"10px 12px",color:"#e2e4f0",fontSize:15,outline:"none",boxSizing:"border-box"},
    btn: (variant) => ({padding:"11px 18px",borderRadius:10,border:"none",cursor:"pointer",fontWeight:700,fontSize:14,background:variant==="primary"?"#6366f1":variant==="danger"?"#ef4444":"#2d3148",color:"#fff",transition:"opacity .2s",opacity:saving?0.6:1}),
    label: {fontSize:12,color:"#8889a8",marginBottom:4,display:"block",fontWeight:600,letterSpacing:".04em",textTransform:"uppercase"},
    nav: {position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:480,background:"#151829",borderTop:"1px solid #2d3148",display:"flex",zIndex:40},
    navBtn: (active) => ({flex:1,padding:"12px 0 10px",background:"none",border:"none",cursor:"pointer",color:active?"#6366f1":"#555870",fontSize:10,fontWeight:700,letterSpacing:".04em",display:"flex",flexDirection:"column",alignItems:"center",gap:3}),
    monthNav: {display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16},
  };

  const MonthNav = () => (
    <div style={s.monthNav}>
      <button onClick={()=>changeMonth(-1)} style={{...s.btn(),padding:"6px 12px"}}>‹</button>
      <span style={{fontWeight:700,fontSize:16,color:"#c4c6e0"}}>{monthLabel}</span>
      <button onClick={()=>changeMonth(1)} style={{...s.btn(),padding:"6px 12px"}} disabled={isCurrentMonth}>›</button>
    </div>
  );

  // ── Overview ──────────────────────────────────────────────────────────────
  const Overview = () => (
    <div style={{padding:"0 16px 16px"}}>
      <MonthNav />
      {loading ? <Spinner /> : <>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10,marginBottom:12}}>
          {[
            {label:"Income",value:fmt(income),color:"#10b981",action:()=>{setIncomeForm({amount:income?String(income):""});setIncomeModal(true);}},
            {label:"Spent",value:fmt(totalSpent),color:"#ef4444"},
            {label:"Left",value:fmt(totalSaved),color:totalSaved>=0?"#6366f1":"#ef4444"},
          ].map(({label,value,color,action})=>(
            <div key={label} onClick={action} style={{...s.card,textAlign:"center",cursor:action?"pointer":"default",padding:"14px 10px"}}>
              <div style={{fontSize:11,color:"#8889a8",fontWeight:700,letterSpacing:".05em",textTransform:"uppercase",marginBottom:6}}>{label}</div>
              <div style={{fontSize:18,fontWeight:800,color}}>{value}</div>
              {action && <div style={{fontSize:10,color:"#555870",marginTop:4}}>tap to edit</div>}
            </div>
          ))}
        </div>

        {income>0 && (
          <div style={{...s.card,marginBottom:12}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
              <span style={{fontSize:13,color:"#8889a8",fontWeight:600}}>Savings Rate</span>
              <span style={{fontSize:13,fontWeight:800,color:savePct>=20?"#10b981":savePct>=0?"#f59e0b":"#ef4444"}}>{savePct}%</span>
            </div>
            <Bar pct={Math.max(0,savePct)} color="#10b981" />
            <div style={{fontSize:11,color:"#555870",marginTop:6}}>Goal: 20% savings</div>
          </div>
        )}

        <div style={s.card}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
            <span style={{fontWeight:700,fontSize:14}}>By Category</span>
            <button onClick={openBudgetModal} style={{...s.btn(),padding:"5px 10px",fontSize:11}}>Set Budgets</button>
          </div>
          {CATEGORIES.filter(c=>spendByCategory[c.id]>0||budgets[c.id]).map(cat=>{
            const spent = spendByCategory[cat.id]||0;
            const budget = budgets[cat.id]||0;
            const pct = budget>0?(spent/budget)*100:0;
            return (
              <div key={cat.id} style={{marginBottom:14}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                  <span style={{fontSize:13}}>{cat.icon} {cat.label}</span>
                  <span style={{fontSize:13,fontWeight:700,color:budget&&spent>budget?"#ef4444":"#e2e4f0"}}>
                    {fmtFull(spent)}{budget?<span style={{color:"#555870",fontWeight:400}}> / {fmtFull(budget)}</span>:""}
                  </span>
                </div>
                {budget>0 && <Bar pct={pct} color={cat.color} />}
              </div>
            );
          })}
          {Object.keys(spendByCategory).length===0 && (
            <div style={{textAlign:"center",color:"#555870",fontSize:13,padding:"16px 0"}}>No spending yet this month</div>
          )}
        </div>

        <button onClick={openAddTx} style={{...s.btn("primary"),width:"100%",fontSize:15,padding:14,borderRadius:14}}>
          + Add Transaction
        </button>
      </>}
    </div>
  );

  // ── Transactions ──────────────────────────────────────────────────────────
  const Transactions = () => (
    <div style={{padding:"0 16px 16px"}}>
      <MonthNav />
      <div style={{overflowX:"auto",display:"flex",gap:8,paddingBottom:12,marginBottom:4}}>
        <button onClick={()=>setFilter("all")} style={s.pill(filter==="all")}>All</button>
        {CATEGORIES.filter(c=>transactions.some(t=>t.category===c.id)).map(c=>(
          <button key={c.id} onClick={()=>setFilter(c.id)} style={s.pill(filter===c.id)}>{c.icon} {c.label}</button>
        ))}
      </div>
      {loading ? <Spinner /> : <>
        {displayTxs.length===0 && <div style={{textAlign:"center",color:"#555870",fontSize:14,padding:"40px 0"}}>No transactions found</div>}
        {displayTxs.map(tx=>{
          const cat = CATEGORIES.find(c=>c.id===tx.category);
          return (
            <div key={tx.id} style={{...s.card,display:"flex",alignItems:"center",gap:12,cursor:"pointer"}} onClick={()=>openEditTx(tx)}>
              <div style={{width:38,height:38,borderRadius:10,background:(cat?.color||"#6b7280")+"22",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18,flexShrink:0}}>{cat?.icon}</div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontWeight:600,fontSize:14,marginBottom:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{tx.note||cat?.label}</div>
                <div style={{fontSize:11,color:"#555870"}}>{tx.date?.slice(0,10)} · {cat?.label}</div>
              </div>
              <div style={{fontWeight:800,fontSize:16,color:tx.type==="income"?"#10b981":"#e2e4f0",flexShrink:0}}>
                {tx.type==="income"?"+":"-"}{fmtFull(tx.amount)}
              </div>
            </div>
          );
        })}
        <button onClick={openAddTx} style={{...s.btn("primary"),width:"100%",fontSize:15,padding:14,borderRadius:14,marginTop:8}}>
          + Add Transaction
        </button>
      </>}
    </div>
  );

  // ── Budgets ───────────────────────────────────────────────────────────────
  const Budgets = () => (
    <div style={{padding:"0 16px 16px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <div style={{fontWeight:700,fontSize:16}}>Budgets — {monthLabel}</div>
        <button onClick={openBudgetModal} style={{...s.btn("primary"),padding:"7px 14px",fontSize:12}}>Edit</button>
      </div>
      {loading ? <Spinner /> : CATEGORIES.map(cat=>{
        const budget = budgets[cat.id]||0;
        const spent = spendByCategory[cat.id]||0;
        const pct = budget>0?(spent/budget)*100:0;
        const over = pct>100;
        const remaining = budget-spent;
        return (
          <div key={cat.id} style={s.card}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
              <span style={{fontWeight:600,fontSize:14}}>{cat.icon} {cat.label}</span>
              {budget>0 ? (
                <span style={{fontSize:12,fontWeight:700,color:over?"#ef4444":"#10b981"}}>
                  {over?`$${Math.abs(remaining).toFixed(0)} over`:`$${remaining.toFixed(0)} left`}
                </span>
              ) : <span style={{fontSize:12,color:"#555870"}}>No budget set</span>}
            </div>
            <div style={{display:"flex",justifyContent:"space-between",fontSize:12,color:"#8889a8",marginBottom:8}}>
              <span>Spent: {fmtFull(spent)}</span>
              <span>Budget: {budget>0?fmtFull(budget):"—"}</span>
            </div>
            {budget>0 && <><Bar pct={pct} color={cat.color} /><div style={{fontSize:11,color:"#555870",marginTop:5,textAlign:"right"}}>{Math.round(pct)}% used</div></>}
          </div>
        );
      })}
    </div>
  );

  // ── Analytics ─────────────────────────────────────────────────────────────
  const Analytics = () => {
    const topCats = CATEGORIES.map(c=>({...c,spent:spendByCategory[c.id]||0})).filter(c=>c.spent>0).sort((a,b)=>b.spent-a.spent).slice(0,5);
    return (
      <div style={{padding:"0 16px 16px"}}>
        <div style={{...s.card}}>
          <div style={{fontWeight:700,fontSize:14,marginBottom:16}}>6-Month Trend</div>
          <div style={{display:"flex",alignItems:"flex-end",gap:6,height:120}}>
            {last6.map(mo=>(
              <div key={mo.key} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:2}}>
                <div style={{width:"100%",display:"flex",flexDirection:"column",justifyContent:"flex-end",gap:2,height:100}}>
                  {mo.income>0 && <div style={{width:"100%",height:`${(mo.income/maxChart)*100}%`,background:"#10b981",borderRadius:"3px 3px 0 0",opacity:.7}} />}
                  <div style={{width:"100%",height:`${(mo.spent/maxChart)*100}%`,background:"#6366f1",borderRadius:"3px 3px 0 0"}} />
                </div>
                <div style={{fontSize:10,color:"#555870",fontWeight:600}}>{mo.label}</div>
              </div>
            ))}
          </div>
          <div style={{display:"flex",gap:16,marginTop:10}}>
            <span style={{fontSize:11,color:"#8889a8"}}><span style={{color:"#6366f1"}}>■</span> Spent</span>
            <span style={{fontSize:11,color:"#8889a8"}}><span style={{color:"#10b981"}}>■</span> Income</span>
          </div>
        </div>

        <div style={s.card}>
          <div style={{fontWeight:700,fontSize:14,marginBottom:14}}>Top Categories — {monthLabel}</div>
          {topCats.length===0 && <div style={{color:"#555870",fontSize:13}}>No spending recorded</div>}
          {topCats.map(cat=>(
            <div key={cat.id} style={{marginBottom:12}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                <span style={{fontSize:13}}>{cat.icon} {cat.label}</span>
                <span style={{fontSize:13,fontWeight:700}}>{fmtFull(cat.spent)}</span>
              </div>
              <Bar pct={(cat.spent/(topCats[0]?.spent||1))*100} color={cat.color} />
            </div>
          ))}
        </div>

        <div style={s.card}>
          <div style={{fontWeight:700,fontSize:14,marginBottom:14}}>This Month</div>
          {[
            {label:"Income",value:fmtFull(income),color:"#10b981"},
            {label:"Spent",value:fmtFull(totalSpent),color:"#ef4444"},
            {label:"Net",value:fmtFull(totalSaved),color:totalSaved>=0?"#6366f1":"#ef4444"},
            {label:"Savings rate",value:`${savePct}%`,color:savePct>=20?"#10b981":"#f59e0b"},
            {label:"Transactions",value:transactions.length,color:"#e2e4f0"},
          ].map(row=>(
            <div key={row.label} style={{display:"flex",justifyContent:"space-between",padding:"8px 0",borderBottom:"1px solid #1e2130"}}>
              <span style={{fontSize:13,color:"#8889a8"}}>{row.label}</span>
              <span style={{fontSize:13,fontWeight:700,color:row.color}}>{row.value}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const tabContent = {overview:<Overview/>,transactions:<Transactions/>,analytics:<Analytics/>,budgets:<Budgets/>};

  return (
    <div style={s.app}>
      <div style={{padding:"20px 20px 0",background:"linear-gradient(180deg,#151829 0%,#0f1120 100%)"}}>
        <div style={{paddingBottom:20,paddingTop:4}}>
          <div style={{fontSize:11,color:"#555870",fontWeight:700,letterSpacing:".1em",textTransform:"uppercase",marginBottom:4}}>Budget Tracker</div>
          <div style={{fontSize:26,fontWeight:800,letterSpacing:"-.02em"}}>
            {{overview:"Overview",transactions:"Transactions",analytics:"Analytics",budgets:"Budgets"}[tab]}
          </div>
        </div>
      </div>

      <div style={{height:12}} />
      {tabContent[tab]}

      <nav style={s.nav}>
        {[{id:"overview",icon:"⬡",label:"Overview"},{id:"transactions",icon:"↕",label:"Transactions"},{id:"budgets",icon:"◎",label:"Budgets"},{id:"analytics",icon:"∿",label:"Analytics"}].map(n=>(
          <button key={n.id} onClick={()=>setTab(n.id)} style={s.navBtn(tab===n.id)}>
            <span style={{fontSize:18}}>{n.icon}</span>{n.label}
          </button>
        ))}
      </nav>

      {/* Add/Edit Transaction */}
      <Modal open={txModal} onClose={()=>setTxModal(false)}>
        <div style={{fontWeight:800,fontSize:18,marginBottom:20}}>{editTx?"Edit Transaction":"Add Transaction"}</div>
        <div style={{display:"flex",gap:8,marginBottom:16}}>
          {["expense","income"].map(t=>(
            <button key={t} onClick={()=>setForm(f=>({...f,type:t}))} style={{flex:1,...s.btn(form.type===t?"primary":""),textTransform:"capitalize"}}>{t}</button>
          ))}
        </div>
        <label style={s.label}>Amount</label>
        <input style={{...s.input,marginBottom:14,fontSize:24,fontWeight:800}} type="number" placeholder="0.00" value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))} />
        {form.type==="expense" && <>
          <label style={s.label}>Category</label>
          <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:14}}>
            {CATEGORIES.map(c=>(
              <button key={c.id} onClick={()=>setForm(f=>({...f,category:c.id}))} style={{...s.pill(form.category===c.id),fontSize:12}}>{c.icon} {c.label}</button>
            ))}
          </div>
        </>}
        <label style={s.label}>Note (optional)</label>
        <input style={{...s.input,marginBottom:14}} placeholder="What was this for?" value={form.note} onChange={e=>setForm(f=>({...f,note:e.target.value}))} />
        <label style={s.label}>Date</label>
        <input style={{...s.input,marginBottom:20}} type="date" value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))} />
        <div style={{display:"flex",gap:10}}>
          <button onClick={saveTx} disabled={saving} style={{...s.btn("primary"),flex:1}}>Save</button>
          {editTx && <button onClick={()=>deleteTx(editTx.id)} disabled={saving} style={s.btn("danger")}>Delete</button>}
          <button onClick={()=>setTxModal(false)} style={s.btn()}>Cancel</button>
        </div>
      </Modal>

      {/* Budgets Modal */}
      <Modal open={budgetModal} onClose={()=>setBudgetModal(false)}>
        <div style={{fontWeight:800,fontSize:18,marginBottom:4}}>Set Budgets</div>
        <div style={{fontSize:13,color:"#8889a8",marginBottom:20}}>{monthLabel}</div>
        {CATEGORIES.map(cat=>(
          <div key={cat.id} style={{marginBottom:14}}>
            <label style={s.label}>{cat.icon} {cat.label}</label>
            <input style={s.input} type="number" placeholder="No limit" value={budgetForm[cat.id]||""} onChange={e=>setBudgetForm(f=>({...f,[cat.id]:e.target.value}))} />
          </div>
        ))}
        <div style={{display:"flex",gap:10,marginTop:20}}>
          <button onClick={saveBudgetsHandler} disabled={saving} style={{...s.btn("primary"),flex:1}}>Save Budgets</button>
          <button onClick={()=>setBudgetModal(false)} style={s.btn()}>Cancel</button>
        </div>
      </Modal>

      {/* Income Modal */}
      <Modal open={incomeModal} onClose={()=>setIncomeModal(false)}>
        <div style={{fontWeight:800,fontSize:18,marginBottom:4}}>Set Income</div>
        <div style={{fontSize:13,color:"#8889a8",marginBottom:20}}>{monthLabel}</div>
        <label style={s.label}>Total Income This Month</label>
        <input style={{...s.input,fontSize:24,fontWeight:800,marginBottom:20}} type="number" placeholder="0.00" value={incomeForm.amount} onChange={e=>setIncomeForm({amount:e.target.value})} />
        <div style={{display:"flex",gap:10}}>
          <button onClick={saveIncomeHandler} disabled={saving} style={{...s.btn("primary"),flex:1}}>Save</button>
          <button onClick={()=>setIncomeModal(false)} style={s.btn()}>Cancel</button>
        </div>
      </Modal>
    </div>
  );
}
