import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, Boxes, Check, ChevronDown, ChevronLeft, ChevronRight, CreditCard, Download, FileBarChart, LayoutDashboard, LogOut, Menu, Moon, Package, Plus, Search, Settings, ShieldCheck, ShoppingBag, Sparkles, Sun, Truck, UsersRound, X, AlertTriangle, Milk, Shapes, Warehouse, ReceiptText, ContactRound, ClipboardList, ListOrdered, ArrowLeftRight, Trash2, Pencil, PanelLeftClose, PanelLeftOpen, SlidersHorizontal, RotateCcw, Eye, EyeOff } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { configs, label, money, modules, seed, type ModuleKey, type Row } from './data';
import { deleteInventoryRecord, fetchDashboardSummary, fetchInventory, importSavedDemoData, saveInventoryRecord, type DashboardSummary } from './api';
import { AnimatedContent, Aurora, GlowCursor, useGlareHover } from './components/ReactBitsEffects';
import TargetCursor from './components/react-bits/TargetCursor/TargetCursor';
import ReactBitsSplitText from './components/react-bits/SplitText/SplitText';


const KEY='stockmate-demo-v1';
const API = '/api/auth';

type AuthUser = { email: string; name: string };
type AuthResponse = { authenticated?: boolean; email?: string; name?: string; error?: string; detail?: string };

async function parseAuthResponse(response: Response): Promise<AuthResponse> {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body !== 'object' || body === null) return {};

  const result = body as Record<string, unknown>;
  return {
    authenticated: result.authenticated === true,
    email: typeof result.email === 'string' ? result.email : undefined,
    name: typeof result.name === 'string' ? result.name : undefined,
    error: typeof result.error === 'string' ? result.error : undefined,
    detail: typeof result.detail === 'string' ? result.detail : undefined,
  };
}

async function getCsrfToken() {
  const response = await fetch(`${API}/csrf/`, { credentials: 'include' });
  if (!response.ok) throw new Error('Unable to prepare a secure sign-in request.');

  const cookie = document.cookie
    .split('; ')
    .find(row => row.startsWith('csrftoken='))
    ?.slice('csrftoken='.length);

  if (!cookie) throw new Error('Could not get a CSRF token. Check the backend cookie configuration.');
  return decodeURIComponent(cookie);
}

async function authRequest(endpoint: string, body?: object): Promise<AuthResponse> {
  const csrfToken = await getCsrfToken();

  const response = await fetch(`${API}/${endpoint}/`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRFToken': csrfToken,
    },
    body: JSON.stringify(body ?? {}),
  });

  const result = await parseAuthResponse(response);

  if (!response.ok) {
    throw new Error(result.error || result.detail || `Authentication failed (${response.status}).`);
  }

  return result;
}

function requireAuthenticatedUser(result: AuthResponse): AuthUser {
  if (!result.authenticated) throw new Error('The server did not confirm the sign-in.');
  return {
    email: result.email || '',
    name: result.name || result.email || 'StockMate user',
  };
}

const getInitial=()=>{try{const stored=localStorage.getItem(KEY);if(!stored)return seed;const parsed=JSON.parse(stored) as Partial<Record<ModuleKey,Row[]>>;return Object.fromEntries(modules.map(key=>[key,Array.isArray(parsed[key])?parsed[key]:seed[key]])) as Record<ModuleKey,Row[]>}catch{return seed}};
const navItems=[['Dashboard','/app',LayoutDashboard],['Products','/app/products',Package],['Categories','/app/categories',Shapes],['Suppliers','/app/suppliers',Truck],['Customers','/app/customers',UsersRound],['Employees','/app/employees',ContactRound],['Dairy Products','/app/dairy-products',Milk],['Purchase Items','/app/purchase-items',ClipboardList],['Sales','/app/sales',ReceiptText],['Sale Items','/app/sale-items',ListOrdered],['Payments','/app/payments',CreditCard],['Warehouses','/app/warehouses',Warehouse],['Stock Transactions','/app/stock-transactions',ArrowLeftRight],['Reports','/app/reports',FileBarChart],['Settings','/app/settings',Settings]] as const;
const fade={hidden:{opacity:0,y:12},show:{opacity:1,y:0,transition:{duration:.35}}};
function App(){
 const [data,setData]=useState<Record<ModuleKey,Row[]>>(getInitial);
 const initialData=useRef(data);
 const [authStatus,setAuthStatus]=useState<'checking'|'authenticated'|'unauthenticated'>('checking');
 const [authUser,setAuthUser]=useState<AuthUser|null>(null);
 const [authError,setAuthError]=useState('');
 const [inventoryLoading,setInventoryLoading]=useState(false);
 const [inventoryError,setInventoryError]=useState('');
 const [backendConnected,setBackendConnected]=useState(false);
 const [dashboardSummary,setDashboardSummary]=useState<DashboardSummary|null>(null);
 const [theme,setTheme]=useState<'light'|'dark'>(()=>localStorage.getItem('stockmate-theme')==='dark'?'dark':'light');
 const [notifications,setNotifications]=useState([{id:1,title:'Low stock: Tata Sampann Toor Dal',detail:'Only 8 units remain',time:'Today',unread:true,path:'/app/products'},{id:2,title:'Dairy expiry reminder',detail:'Amul Cream expires today',time:'Today',unread:true,path:'/app/dairy-products'},{id:3,title:'Payment awaiting settlement',detail:'Customer payment marked pending',time:'Yesterday',unread:true,path:'/app/payments'}]);

 useEffect(()=>{
  let active=true;
  localStorage.removeItem('stockmate-auth');
  fetch(`${API}/me/`,{credentials:'include'})
   .then(async response=>{
    if(!response.ok)throw new Error(`Session check failed (${response.status}).`);
    const result=await parseAuthResponse(response);
    if(active){
     if(result.authenticated){
      setAuthUser({email:result.email||'',name:result.name||result.email||'StockMate user'});
      setAuthStatus('authenticated');
     }else{
      setAuthStatus('unauthenticated');
     }
    }
   })
   .catch(error=>{
    if(active){
     setAuthError(error instanceof Error?`Unable to check your sign-in session. ${error.message}`:'Unable to check your sign-in session.');
     setAuthStatus('unauthenticated');
    }
   });
  return()=>{active=false};
 },[]);
 useEffect(()=>{
  if(authStatus!=='authenticated')return;
  let active=true;
  setInventoryLoading(true);
  setInventoryError('');
  const loadInventory=async()=>{
   try{
    let remoteData=await fetchInventory();
    if(Object.values(remoteData).every(rows=>rows.length===0)){
     await importSavedDemoData(initialData.current);
     remoteData=await fetchInventory();
    }
    const summary=await fetchDashboardSummary();
    if(active){
     setData(remoteData);
     setDashboardSummary(summary);
     setBackendConnected(true);
    }
   }catch(error){
    if(active){
     setInventoryError(error instanceof Error?error.message:'Unable to load inventory from the server.');
     setBackendConnected(false);
    }
   }finally{
    if(active)setInventoryLoading(false);
   }
  };
  void loadInventory();
  return()=>{active=false};
 },[authStatus]);
 useEffect(()=>{if(!backendConnected)localStorage.setItem(KEY,JSON.stringify(data))},[data,backendConnected]);
 useEffect(()=>{
  if(!backendConnected)return;
  let active=true;
  fetchDashboardSummary().then(summary=>{if(active)setDashboardSummary(summary)}).catch(error=>{
   if(active)setInventoryError(error instanceof Error?error.message:'Unable to refresh dashboard totals.');
  });
  return()=>{active=false};
 },[data,backendConnected]);
 useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('stockmate-theme',theme)},[theme]);
 const login=useCallback((user:AuthUser)=>{
  setAuthUser(user);
  setAuthError('');
  setAuthStatus('authenticated');
 },[]);
 const logout=async()=>{
  setAuthError('');
  try{
   const result=await authRequest('logout');
   if(result.authenticated)throw new Error('The server did not end the session.');
   setAuthUser(null);
   setAuthStatus('unauthenticated');
  }catch(error){
   setAuthError(error instanceof Error?`Unable to log out. ${error.message}`:'Unable to log out.');
  }
 };
 const reset=()=>{if(backendConnected){setInventoryError('Database-backed inventory cannot be reset from browser settings. No records were changed.');return}setData(seed);localStorage.removeItem(KEY)};
 const location=useLocation();
 const showTargetCursor=location.pathname==="/"||location.pathname.startsWith("/app");
 const checking=<main className="auth-loading" role="status">Checking your sign-in session…</main>;
 return <>{showTargetCursor&&<><GlowCursor/><TargetCursor targetSelector="a,button,[role=button],input,select,summary,.metric-card,.panel,.solution-grid article,.module-pills>div,.feature-image,.preview-window" cursorColor="#2368d4" cursorColorOnTarget="#20b6a6" hideDefaultCursor={false} size={28} cornerSize={9} thickness={2} padding={5} dotSize={4} blendMode="normal" showLabel={false} clickEffect={false} container={null}/></>}<Routes>
  <Route path="/" element={<Landing theme={theme} onThemeChange={setTheme}/>}/>
  <Route path="/privacy" element={<LegalPage type="privacy"/>}/>
  <Route path="/terms" element={<LegalPage type="terms"/>}/>
  <Route path="/login" element={authStatus==='checking'?checking:authStatus==='authenticated'?<Navigate to="/app" replace/>:<Login onLogin={login} initialError={authError}/>}/>
  <Route path="/app/*" element={authStatus==='checking'?checking:authStatus==='authenticated'&&authUser?<><Shell theme={theme} onThemeChange={setTheme} onLogout={logout} notifications={notifications} setNotifications={setNotifications}><>{inventoryError&&<div className="form-error" role="alert">Django inventory is unavailable: {inventoryError} Saved browser data is shown; changes will not reach the database.</div>}{inventoryLoading&&<div className="schema-banner" role="status">Syncing inventory with Django…</div>}<Routes>
   <Route index element={<Dashboard data={data} theme={theme} loading={inventoryLoading} summary={dashboardSummary}/>}/>
   <Route path="products" element={<ModulePage data={data} setData={setData} loading={inventoryLoading}/>}/>
   <Route path="categories" element={<ModulePage data={data} setData={setData} loading={inventoryLoading}/>}/>
   <Route path="suppliers" element={<ModulePage data={data} setData={setData} loading={inventoryLoading}/>}/>
   <Route path="customers" element={<ModulePage data={data} setData={setData} loading={inventoryLoading}/>}/>
   <Route path="employees" element={<ModulePage data={data} setData={setData} loading={inventoryLoading}/>}/>
   <Route path="dairy-products" element={<ModulePage data={data} setData={setData} loading={inventoryLoading}/>}/>
   <Route path="purchase-items" element={<ModulePage data={data} setData={setData} loading={inventoryLoading}/>}/>
   <Route path="sales" element={<ModulePage data={data} setData={setData} loading={inventoryLoading}/>}/>
   <Route path="sale-items" element={<ModulePage data={data} setData={setData} loading={inventoryLoading}/>}/>
   <Route path="payments" element={<ModulePage data={data} setData={setData} loading={inventoryLoading}/>}/>
   <Route path="warehouses" element={<ModulePage data={data} setData={setData} loading={inventoryLoading}/>}/>
   <Route path="stock-transactions" element={<ModulePage data={data} setData={setData} loading={inventoryLoading}/>}/>
   <Route path="reports" element={<>{!inventoryLoading&&Object.values(data).every(rows=>rows.length===0)&&<div className="empty-state" role="status">No database records are available for reports yet.</div>}<Reports data={data}/></>}/>
   <Route path="settings" element={<SettingsPage theme={theme} onThemeChange={setTheme} onReset={reset}/>}/>
   <Route path="*" element={<Dashboard data={data} theme={theme} loading={inventoryLoading} summary={dashboardSummary}/>}/>
  </Routes></></Shell>{authError&&<div className="auth-global-error" role="alert">{authError}</div>}</>:<Navigate to="/login" replace/>}/>
 </Routes></>
}

function LegalPage({type}:{type:'privacy'|'terms'}){
 const isPrivacy=type==='privacy';
 const sectionStyle:React.CSSProperties={
  marginTop:30,
  paddingTop:22,
  borderTop:'1px solid var(--line)'
 };
 const paragraphStyle:React.CSSProperties={
  fontSize:14,
  lineHeight:1.85,
  color:'var(--muted)',
  margin:'12px 0 0'
 };
 const headingStyle:React.CSSProperties={
  fontSize:17,
  lineHeight:1.4,
  fontWeight:700,
  letterSpacing:'-.3px',
  color:'var(--ink)',
  margin:0
 };
 return <main style={{
  minHeight:'100vh',
  padding:0,
  background:'var(--page-bg, #f4f6f9)',
  color:'var(--ink)'
 }}>
  <article style={{
   maxWidth:'none',
   margin:0,
   padding:'clamp(28px,6vw,90px)',
   background:'var(--surface)',
   border:'1px solid var(--line)',
   borderRadius:0,
   boxShadow:'var(--card-shadow, 0 12px 40px rgba(20,35,60,.06))'
  }}>
   <Link to="/" className="text-link">&#8592; Back to StockMate</Link>

   <header style={{
    marginTop:38,
    paddingBottom:26,
    borderBottom:'1px solid var(--line)'
   }}>
    <div className="eyebrow">STOCKMATE / LEGAL</div>
    <h1 style={{
     fontSize:'clamp(30px,5vw,44px)',
     lineHeight:1.15,
     letterSpacing:'-1.8px',
     fontWeight:800,
     color:'var(--ink)',
     margin:'14px 0 12px'
    }}>
     {isPrivacy?'Privacy Policy':'Terms of Service'}
    </h1>
    <p style={{...paragraphStyle,margin:0,fontSize:12}}>
     Effective date: 30 December 2026
    </p>
   </header>

   {isPrivacy?<div>
    <p style={paragraphStyle}>This policy explains what information StockMate processes when you use the StockMate inventory-management application and how that information is used. StockMate is a project demonstration and workspace for managing inventory-related records.</p>

    <section style={sectionStyle}><h2 style={headingStyle}>1. Information we process</h2><p style={paragraphStyle}>Depending on how you use StockMate, information may include your name and email address provided during account sign-in; account and session information needed to authenticate you; and inventory records that you enter, such as products, categories, suppliers, customers, employees, purchases, sales, payments, warehouses and stock transactions.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>2. Google sign-in</h2><p style={paragraphStyle}>If you choose Google sign-in, Google provides an authentication credential and basic profile information such as your name and email address. StockMate sends the credential to its server for verification and uses the verified account information to sign you in. StockMate does not receive your Google password. Google's use of information is governed by Google's own privacy policy.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>3. How information is used</h2><p style={paragraphStyle}>Information is used to authenticate accounts, provide the inventory workspace, display and update inventory records, generate reports, maintain session security and troubleshoot service issues. StockMate does not state or promise that information is used for advertising.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>4. Storage and browser data</h2><p style={paragraphStyle}>Account and inventory information submitted to the application is processed by its Django backend and database. When browser fallback mode is used, sample or fallback inventory data may be stored in this browser's local storage. The selected interface theme is also stored locally. Session and security cookies may be used for sign-in and request protection. Clearing browser storage or cookies may remove local preferences or sign you out.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>5. Service providers and sharing</h2><p style={paragraphStyle}>The application relies on hosting, database and authentication infrastructure to operate. Information may be processed by those providers as necessary to deliver the service. We do not sell personal information. Information may also be disclosed where required by applicable law or to protect the security of the application.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>6. Retention and deletion</h2><p style={paragraphStyle}>Information is retained while needed to operate the application and maintain its records. To request access, correction or deletion of account-related information, contact the StockMate developer using the developer contact email listed on the StockMate Google OAuth consent screen. Some records may remain in backups or be retained where legally required.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>7. Security</h2><p style={paragraphStyle}>StockMate uses server-side authentication and security measures such as session and CSRF protections. No internet service can guarantee absolute security. Do not enter confidential or highly sensitive information into this project demonstration.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>8. Children's privacy</h2><p style={paragraphStyle}>StockMate is not designed to collect personal information from children, and users should not submit information about children through the application.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>9. Changes and contact</h2><p style={paragraphStyle}>This policy may be updated as the application changes. The effective date above will be revised when material changes are made. For privacy questions or requests, use the developer contact email displayed on the StockMate Google OAuth consent screen.</p></section>
   </div>:<div>
    <p style={paragraphStyle}>By accessing or using StockMate, you agree to these terms. If you do not agree, do not use the application.</p>

    <section style={sectionStyle}><h2 style={headingStyle}>1. Purpose of the application</h2><p style={paragraphStyle}>StockMate is an inventory-management project demonstration. Features, sample figures and example records may be illustrative and may not be suitable for making real business, financial or operational decisions.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>2. Accounts and access</h2><p style={paragraphStyle}>You are responsible for keeping your sign-in credentials secure and for activity performed through your account. You must provide accurate information and must not attempt to access another person's account or data without permission.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>3. Acceptable use</h2><p style={paragraphStyle}>Do not misuse the application, interfere with its operation, attempt unauthorized access, upload malicious content or use the service in a way that violates applicable law or another person's rights.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>4. Data and accuracy</h2><p style={paragraphStyle}>You are responsible for the accuracy and appropriateness of information you enter. Verify records and reports independently before relying on them. Do not submit passwords, payment-card details or other sensitive information in inventory fields.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>5. Availability and changes</h2><p style={paragraphStyle}>Features may change, be interrupted or become unavailable. We may update, suspend or discontinue parts of the application as the project develops.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>6. No warranties</h2><p style={paragraphStyle}>To the extent permitted by applicable law, StockMate is provided on an "as is" and "as available" basis, without guarantees that it will be uninterrupted, error-free or fit for a particular business purpose.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>7. Limitation</h2><p style={paragraphStyle}>To the extent permitted by applicable law, the project developer is not liable for indirect or consequential loss arising from reliance on the application's sample data, reports, availability or operation.</p></section>

    <section style={sectionStyle}><h2 style={headingStyle}>8. Changes and contact</h2><p style={paragraphStyle}>These terms may be updated as the application changes. Continued use after an update means you accept the revised terms. For questions, use the developer contact email displayed on the StockMate Google OAuth consent screen.</p></section>
   </div>}

   <div style={{
    marginTop:42,
    paddingTop:24,
    borderTop:'1px solid var(--line)',
    display:'flex',
    gap:22,
    flexWrap:'wrap',
    fontSize:12,
    fontWeight:600
   }}>
    <Link to="/privacy" style={{color:'var(--blue)'}}>Privacy Policy</Link>
    <Link to="/terms" style={{color:'var(--blue)'}}>Terms of Service</Link>
    <Link to="/" style={{color:'var(--muted)'}}>StockMate home</Link>
   </div>
  </article>
 </main>;
}
function CountUp({to,pad=false}:{to:number;pad?:boolean}){const reduce=useReducedMotion();const [count,setCount]=useState(reduce?to:0);useEffect(()=>{if(reduce){setCount(to);return}let frame=0;const start=performance.now();const tick=(now:number)=>{const progress=Math.min(1,(now-start)/900);setCount(Math.round(to*(1-Math.pow(1-progress,3))));if(progress<1)frame=requestAnimationFrame(tick)};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)},[to,reduce]);return <>{pad?String(count).padStart(2,'0'):count}</>}

function Landing({theme,onThemeChange}:{theme:'light'|'dark';onThemeChange:(theme:'light'|'dark')=>void}){const [menu,setMenu]=useState(false);const heroGlareRef=useGlareHover<HTMLAnchorElement>();return <main className="landing"><Aurora theme={theme}/>
 <header className="land-nav"><Link to="/" className="brand"><span className="brand-mark"><Boxes size={21}/></span><span>StockMate<span className="brand-dot">.</span></span></Link><nav className={menu?'land-nav-open':''}>{[['Home','#home'],['Features','#features'],['Solutions','#solutions'],['Modules','#modules'],['Analytics','#analytics'],['About','#about'],['Contact','#contact']].map(([x,y])=><a key={x} href={y} onClick={()=>setMenu(false)}>{x}</a>)}</nav><Link className="button button-dark nav-login" to="/login">Log in <ArrowRight size={15}/></Link><button type="button" className="icon-button theme-toggle land-theme-toggle" onClick={()=>onThemeChange(theme==='light'?'dark':'light')} title={theme==='light'?'Switch to dark mode':'Switch to light mode'} aria-label={theme==='light'?'Switch to dark mode':'Switch to light mode'}>{theme==='light'?<Moon size={17}/>:<Sun size={17}/>}</button><button className="icon-button mobile-menu" aria-label="Toggle navigation" aria-expanded={menu} onClick={()=>setMenu(!menu)}>{menu?<X/>:<Menu/>}</button></header>
 <AnimatedContent className="landing-reveal landing-hero-reveal" trigger="mount" delay={0.06} stagger={0.12}><section className="hero" id="home"><div className="hero-glow"/><div className="hero-copy"><div className="eyebrow"><span className="live-dot"/> INVENTORY, IN CONTROL</div><h1><ReactBitsSplitText text="See your stock in a clearer light." tag="span" className="landing-hero-split" splitType="words" textAlign="left" delay={55} duration={.8} rootMargin="0px" trigger="load" effect="rise"/></h1><p className="hero-text">A smarter way to run the moving parts of your business. Keep products, people and performance in sync, all from one considered workspace.</p><div className="hero-actions"><Link ref={heroGlareRef} to="/login" className="button button-blue glare-hover">Explore the workspace <ArrowRight size={17}/></Link><a href="#features" className="button button-quiet">Discover StockMate <ArrowDownRight size={16}/></a></div><div className="hero-proof"><span className="avatar-stack"><i>SM</i><i>RK</i><i>AP</i></span><span>Built for better everyday decisions</span></div></div>
 <motion.div className="hero-visual" initial={{opacity:0,x:24}} animate={{opacity:1,x:0}} transition={{duration:.7}}><div className="preview-window"><div className="preview-top"><div className="preview-brand"><span className="mini-mark"><Boxes size={13}/></span> StockMate <span className="preview-divider"/> <span className="preview-caption">OVERVIEW</span></div><div className="preview-dots"><i/><i/><i/></div></div><div className="preview-body"><aside className="preview-side"><div className="preview-active"><LayoutDashboard size={13}/></div>{[Package,Truck,UsersRound,FileBarChart].map((I,i)=><span key={i}><I size={13}/></span>)}</aside><div className="preview-content"><div className="preview-heading"><div><small>INVENTORY OVERVIEW</small><h3>{greeting()}, Nidhi</h3></div><span className="preview-chip">? LIVE</span></div><div className="preview-kpis"><div><small>Total inventory value</small><b>? 24.8L</b><span className="positive">? 12.8%</span></div><div><small>Orders this month</small><b>1,284</b><span className="positive">? 8.2%</span></div><div><small>Low stock items</small><b>08</b><span className="warning">Needs attention</span></div></div><div className="preview-chart"><div className="chart-label"><b>Stock movement</b><small>Last 7 days ?</small></div><svg viewBox="0 0 520 130" preserveAspectRatio="none"><defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2a7fff" stopOpacity=".22"/><stop offset="1" stopColor="#2a7fff" stopOpacity="0"/></linearGradient></defs><path d="M0 92 C40 88 55 58 90 66 S130 104 170 78 S220 32 255 48 S305 84 345 54 S405 31 430 43 S485 22 520 12 L520 130 L0 130Z" fill="url(#fill)"/><path d="M0 92 C40 88 55 58 90 66 S130 104 170 78 S220 32 255 48 S305 84 345 54 S405 31 430 43 S485 22 520 12" fill="none" stroke="#2678ed" strokeWidth="3"/></svg><div className="chart-days"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span></div></div><div className="preview-footer"><span><i className="tiny green"/> Stock received</span><b>+248 units</b><span>Today, 10:42 AM</span></div></div></div></div><div className="floating-note"><span className="float-icon"><Activity size={16}/></span><span><b>Inventory health</b><small>Looking healthy <strong>? 4.6%</strong></small></span></div></motion.div>
 <div className="hero-bottom"><span>MADE FOR THE WAY BUSINESS MOVES</span><div><b>RETAIL</b><b>WHOLESALE</b><b>GROCERY</b><b>OPERATIONS</b></div><span className="hero-scroll">SCROLL TO EXPLORE ?</span></div></section></AnimatedContent>
 <AnimatedContent className="landing-reveal" trigger="scroll" delay={0} stagger={0.1}><section className="metric-strip"><div><b><CountUp to={12}/><span>+</span></b><small>CONNECTED MODULES</small></div><div><b><CountUp to={360}/><span>°</span></b><small>INVENTORY VISIBILITY</small></div><div><b><CountUp to={1} pad/></b><small>SHARED SOURCE OF TRUTH</small></div><div className="metric-note">Clarity across every<br/>corner of your operation.</div></section></AnimatedContent>
 <AnimatedContent className="landing-reveal" trigger="scroll" delay={0.06} stagger={0.1}><section id="about" className="section about-section"><div className="section-side"><div className="eyebrow">01 / ABOUT StockMate</div><h2>Good operations<br/>start with <em>clarity.</em></h2></div><div className="about-copy"><p className="large-copy">StockMate gives growing teams a calmer, more connected way to manage the work behind the shelves.</p><p>From the first delivery to the final sale, your business generates a lot of moving information. StockMate brings the essentials together, so teams can spend less time chasing updates and more time making confident decisions.</p><Link to="/login" className="text-link">Get to know the workspace <ArrowRight size={15}/></Link></div></section></AnimatedContent>
 <AnimatedContent className="landing-reveal" trigger="scroll" delay={0.08} stagger={0.08}><section id="solutions" className="section solutions-section"><div className="section-heading"><div><div className="eyebrow">02 / THE EVERYDAY, MADE EASIER</div><h2>Less guesswork.<br/><em>More good work.</em></h2></div><p>Running inventory shouldn't mean running in circles. StockMate connects the dots between the details your team depends on.</p></div><div className="solution-grid"><article><span className="solution-icon"><Search/></span><h3>Find what's getting missed</h3><p>Spot low stock, ageing items and pending payments before they turn into a fire drill.</p><small>01 Ã¢â‚¬â€ GET AHEAD OF IT</small></article><article><span className="solution-icon amber"><ArrowLeftRight/></span><h3>Follow every movement</h3><p>See how items move from receiving to storage to sale, with one consistent record.</p><small>02 Ã¢â‚¬â€ KEEP IT CONNECTED</small></article><article><span className="solution-icon ink"><FileBarChart/></span><h3>Make the next call clearer</h3><p>Turn daily activity into useful signals, without stitching together scattered sheets.</p><small>03 Ã¢â‚¬â€ MOVE WITH CONFIDENCE</small></article></div></section></AnimatedContent>
 <AnimatedContent className="landing-reveal" trigger="scroll" delay={0.08} stagger={0.08}><section id="features" className="feature-section"><div className="feature-image"><div className="feature-orbit orbit1"/><div className="feature-orbit orbit2"/><div className="feature-card fc-main"><div className="fc-title"><span className="live-dot"/> LIVE STOCK POSITION</div><div className="fc-number">18,642 <small>units</small></div><div className="fc-bar"><i style={{width:'76%'}}/></div><div className="fc-scale"><span>0</span><span>Capacity used 76%</span><span>24k</span></div><div className="fc-tags"><span>IN STOCK <b>14,208</b></span><span>LOW STOCK <b>318</b></span><span>OUT <b>42</b></span></div></div><div className="fc-float">+ 248 units received <span>?</span></div><div className="feature-index">STOCK POSITION / 01</div></div><div className="feature-copy"><div className="eyebrow">03 / BUILT AROUND YOUR RHYTHM</div><h2>Know what's<br/>on hand. <em>Always.</em></h2><p>Get the full picture of what's moving, what needs attention and what's ready for the next customer. Clear signals, right where you need them.</p><ul className="check-list"><li><Check size={16}/> Live quantities at a glance</li><li><Check size={16}/> Practical low-stock alerts</li><li><Check size={16}/> Product and dairy kept distinct</li><li><Check size={16}/> Warehouse capacity, made visible</li></ul><Link to="/login" className="text-link">See inventory in action <ArrowRight size={15}/></Link></div></section></AnimatedContent>
 <AnimatedContent className="landing-reveal" trigger="scroll" delay={0.08} stagger={0.08}><section id="modules" className="modules-section"><div className="section-heading"><div><div className="eyebrow">04 / ONE WORKSPACE, EVERY TEAM</div><h2>All the pieces.<br/><em>In their place.</em></h2></div><p>Built around the real relationships in your inventory: products, suppliers, customers, sales and the stock movements that connect them.</p></div><div className="module-pills">{modules.map((m,i)=><div key={m}><span>{String(i+1).padStart(2,'0')}</span><b>{m}</b><ArrowRight size={14}/></div>)}</div><div className="schema-note"><ShieldCheck size={17}/><span>Modeled from the supplied Inventorydb schema. Payments and purchase records follow the fields defined in SQL.</span></div></section></AnimatedContent>
 <AnimatedContent className="landing-reveal" trigger="scroll" delay={0.08} stagger={0.08}><section id="analytics" className="analytics-section"><div className="analytics-copy"><div className="eyebrow">05 / SIGNAL IN THE NOISE</div><h2>See the story<br/>behind the <em>numbers.</em></h2><p>Thoughtful summaries and clear visual reports help you understand what changed, where it changed and what might need your attention next.</p><div className="analytics-stat"><b>04<span>.</span>6%</b><span><strong>Inventory health</strong><small>Improved over the last 30 days</small></span><ArrowUpRight size={18}/></div></div><div className="analytics-chart"><div className="ac-head"><div><small>OPERATIONS / ACTIVITY</small><b>Stock movement</b></div><span>LAST 7 DAYS ?</span></div><div className="ac-graph"><div className="y-labels"><span>400</span><span>300</span><span>200</span><span>100</span></div><div className="ac-bars">{[42,66,55,78,50,88,70].map((h,i)=><div key={i}><i style={{height:`${h}%`}}/><small>{['M','T','W','T','F','S','S'][i]}</small></div>)}</div></div><div className="ac-legend"><span><i className="legend-blue"/> Incoming stock</span><span><i className="legend-amber"/> Outgoing stock</span></div></div></section></AnimatedContent>
 <AnimatedContent className="landing-reveal" trigger="scroll" delay={0.08} stagger={0.08}><section className="benefits-section"><div className="eyebrow">06 / DESIGNED FOR THE WHOLE TEAM</div><div className="benefit-row"><h2>Less friction.<br/><em>More forward.</em></h2><div className="benefits">{[['01','One reliable view','Keep shared records consistent across teams.'],['02','Earlier signals','Catch exceptions while there is still time to act.'],['03','A steadier workflow','Make daily inventory work simpler to follow.']].map(([n,t,d])=><div key={n}><span>{n}</span><b>{t}</b><small>{d}</small><ArrowUpRight size={16}/></div>)}</div></div></section></AnimatedContent>
 <AnimatedContent className="landing-reveal" trigger="scroll" delay={0.08} stagger={0.08}><section className="testimonial"><div className="eyebrow">A NOTE FROM THE FLOOR</div><blockquote>When the details are easier to see, it gets a little easier to make the next decision well.</blockquote><div className="testimonial-credit"><span className="credit-avatar">AS</span><span><b>Illustrative testimonial</b><small>Representative demo content</small></span><span className="illustrative-tag">ILLUSTRATIVE</span></div></section></AnimatedContent>
 <AnimatedContent className="landing-reveal" trigger="scroll" delay={0.08} stagger={0.08}><section className="faq-section"><div><div className="eyebrow">QUESTIONS, ANSWERED</div><h2>A few things<br/>you might <em>wonder.</em></h2></div><div className="faq-list">{[['Is StockMate connected to a live database?','Yes. Authenticated inventory records are stored in Django\'s SQLite database. Saved browser demo data is imported only when the inventory database is empty.'],['Does StockMate use the supplied database structure?','Yes. Module fields and relationships follow the supplied SQL. Purchase records keep the integer purchase_id because the schema has no Purchases header table.'],['Can I reset the example data?','The browser fallback can be reset while offline. Database-backed inventory records are not deleted from Settings.'],['What are the demo login details?','Use your registered email and password or the configured Google account. There is no shared demo password.']].map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={17}/></summary><p>{a}</p></details>)}</div></section></AnimatedContent>
 <AnimatedContent className="landing-reveal" trigger="scroll" delay={0.08} stagger={0.08}><section className="cta-section" id="contact"><div className="cta-spark"><Sparkles/></div><div className="eyebrow">READY WHEN YOU ARE</div><h2>Make room for<br/><em>better decisions.</em></h2><p>Take a closer look at a calmer way to run inventory operations.</p><Link to="/login" className="button button-light">Enter the demo workspace <ArrowRight size={16}/></Link></section></AnimatedContent>
 <AnimatedContent className="landing-reveal landing-footer-reveal" trigger="scroll" delay={0.04} stagger={0.08}><footer className="land-footer"><Link to="/" className="brand"><span className="brand-mark"><Boxes size={21}/></span><span>StockMate<span className="brand-dot">.</span></span></Link><span>Inventory, in control.</span><div><a href="#features">Features</a><a href="#modules">Modules</a><a href="#contact">Contact</a><Link to="/privacy">Privacy Policy</Link><Link to="/terms">Terms of Service</Link><Link to="/login">Explore workspace</Link></div><small>Ã‚Â© 2026 StockMate Ã‚Â· Frontend demonstration</small></footer></AnimatedContent>
 </main>}

function Login({onLogin,initialError}:{onLogin:(user:AuthUser)=>void;initialError?:string}){
 const [show,setShow]=useState(false);
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [error,setError]=useState(initialError||'');
 const [googleError,setGoogleError]=useState('');
 const [busy,setBusy]=useState(false);
 const busyRef=useRef(false);
 const googleButton=useRef<HTMLDivElement>(null);
 const nav=useNavigate();
 const googleClientId=import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

 const finishGoogleLogin=useCallback(async({credential}:GoogleCredentialResponse)=>{
  if(busyRef.current)return;
  if(!credential){setError('Google did not return a sign-in credential. Please try again.');return}
  busyRef.current=true;
  setBusy(true);
  setError('');
  try{
   const user=requireAuthenticatedUser(await authRequest('google',{credential}));
   onLogin(user);
   nav('/app',{replace:true});
  }catch(loginError){
   setError(loginError instanceof Error?loginError.message:'Google sign-in failed. Please try again.');
  }finally{
   busyRef.current=false;
   setBusy(false);
  }
 },[nav,onLogin]);

 useEffect(()=>{
  if(!googleClientId){
   setGoogleError('Google Sign-In is not configured. Set VITE_GOOGLE_CLIENT_ID in the frontend environment.');
   return;
  }

  let cancelled=false;
  let script=document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]');
  const initialize=()=>{
   if(cancelled||!window.google||!googleButton.current)return;
   window.google.accounts.id.initialize({client_id:googleClientId,callback:finishGoogleLogin});
   window.google.accounts.id.renderButton(googleButton.current,{
    theme:'outline',
    size:'large',
    text:'continue_with',
    width:Math.min(googleButton.current.clientWidth,390),
   });
   setGoogleError('');
  };
  const handleScriptError=()=>setGoogleError('Google Sign-In could not load. Check your internet connection and try again.');

  if(window.google){
   initialize();
  }else{
   if(!script){
    script=document.createElement('script');
    script.src='https://accounts.google.com/gsi/client';
    script.async=true;
    script.defer=true;
   }
   script.addEventListener('load',initialize);
   script.addEventListener('error',handleScriptError);
   if(!script.isConnected)document.head.appendChild(script);
  }

  return()=>{
   cancelled=true;
   script?.removeEventListener('load',initialize);
   script?.removeEventListener('error',handleScriptError);
  };
 },[finishGoogleLogin,googleClientId]);

 useEffect(()=>setError(initialError||''),[initialError]);

 const submitEmailLogin=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  if(busyRef.current)return;
  busyRef.current=true;
  setBusy(true);
  setError('');
  try{
   const user=requireAuthenticatedUser(await authRequest('login',{email,password}));
   onLogin(user);
   nav('/app',{replace:true});
  }catch(loginError){
   setError(loginError instanceof Error?loginError.message:'Sign-in failed. Please check your connection and try again.');
  }finally{
   busyRef.current=false;
   setBusy(false);
  }
 };

 return <div className="login-page">
  <div className="login-left">
   <Link to="/" className="brand"><span className="brand-mark"><Boxes size={21}/></span><span>StockMate<span className="brand-dot">.</span></span></Link>
   <div className="login-quote"><div className="eyebrow">INVENTORY, IN CONTROL</div><h1>Make the<br/>moving parts<br/><em>make sense.</em></h1><p>A connected workspace for clear stock, confident teams and better everyday decisions.</p></div>
   <div className="login-left-bottom"><span>SECURE DJANGO SESSION</span><span>INVENTORY RECORDS SYNC WITH DJANGO</span></div>
  </div>
  <div className="login-right">
   <div className="login-box">
    <Link to="/" className="back-home">&#8592; Back to StockMate</Link>
    <div className="eyebrow">WELCOME BACK</div>
    <h2>Sign in to your workspace</h2>
    <p className="login-sub">Sign in with your StockMate account or continue with Google.</p>
    <form onSubmit={submitEmailLogin}>
     <label>Email address<input required type="email" value={email} onChange={event=>setEmail(event.target.value)} placeholder="you@company.com"/></label>
     <label>Password<div className="password-wrap"><input required type={show?'text':'password'} value={password} onChange={event=>setPassword(event.target.value)}/><button type="button" className="password-toggle" onClick={()=>setShow(!show)} aria-label="Show or hide password">{show?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>
     <div className="login-options"><label className="remember"><input type="checkbox" defaultChecked/> Remember me</label><button type="button" className="forgot" onClick={()=>setError('Password reset is not available. Contact your administrator.')}>Forgot password?</button></div>
     {error&&<div className="form-error" role="alert">{error}</div>}
     <button className="button button-blue sign-in" disabled={busy}>{busy?'Signing in…':'Sign in'} <ArrowRight size={16}/></button>
    </form>
    <div className="login-divider"><span>OR</span></div>
    <div ref={googleButton} className="google-sign-in-button"/>
    {googleError&&<div className="google-auth-note" role="status">{googleError}</div>}
    <p className="auth-note"><ShieldCheck size={14}/> Secure sign-in with your StockMate account.</p>
   </div>
   <div className="login-foot">Ã‚Â© 2026 StockMate <span>Ã‚Â·</span> Built for clear operations</div>
  </div>
 </div>;
}

function Shell({children,onLogout,notifications,setNotifications,theme,onThemeChange}:{children:React.ReactNode;onLogout:()=>void;theme:'light'|'dark';onThemeChange:(theme:'light'|'dark')=>void;notifications:{id:number;title:string;detail:string;time:string;unread:boolean;path:string}[];setNotifications:React.Dispatch<React.SetStateAction<{id:number;title:string;detail:string;time:string;unread:boolean;path:string}[]>>}){const [collapsed,setCollapsed]=useState(false),[drawer,setDrawer]=useState(false),[search,setSearch]=useState(''),[notice,setNotice]=useState(false);const loc=useLocation();const title=navItems.find(([_,url])=>url===loc.pathname)?.[0]??'Dashboard';const count=notifications.filter(n=>n.unread).length;return <div className={`app-shell ${collapsed?'is-collapsed':''}`}><aside className={`sidebar ${drawer?'drawer-open':''}`}><Link to="/app" className="brand side-brand"><span className="brand-mark"><Boxes size={20}/></span>{!collapsed&&<span>StockMate<span className="brand-dot">.</span></span>}</Link><button className="side-collapse" onClick={()=>setCollapsed(!collapsed)} title={collapsed?'Expand sidebar':'Collapse sidebar'} aria-label={collapsed?'Expand sidebar':'Collapse sidebar'}>{collapsed?<PanelLeftOpen size={16}/>:<PanelLeftClose size={16}/>}</button><div className="side-label">WORKSPACE</div><nav className="side-nav">{navItems.map(([name,url,Icon])=><Link key={name} to={url} className={loc.pathname===url?'active':''} title={collapsed?name:''} onClick={()=>setDrawer(false)}><Icon size={18}/>{!collapsed&&<span>{name}</span>}{name==='Products'&&!collapsed&&<b className="nav-count">15</b>}</Link>)}</nav><div className="sidebar-bottom"><div className="demo-tag"><span className="live-dot"/>{!collapsed&&<><span>DEMO WORKSPACE</span><span className="demo-pill">LOCAL</span></>}</div><div className="profile-row"><div className="profile-avatar">NI</div>{!collapsed&&<div className="profile-meta"><b>Nidhi</b><small>Store manager</small></div>}<button className="logout-btn" onClick={onLogout} title="Log out"><LogOut size={17}/></button></div></div></aside><main className="main-area"><header className="topbar"><div className="top-left"><button className="icon-button mobile-menu" onClick={()=>setDrawer(true)}><Menu size={19}/></button><div className="crumb"><span>Workspace</span><ChevronRight size={14}/><b>{title}</b></div></div><div className="top-actions"><label className="global-search"><Search size={16}/><input placeholder="Search workspace…" value={search} onChange={e=>setSearch(e.target.value)}/><kbd>? K</kbd></label><button type="button" className="icon-button theme-toggle" onClick={()=>onThemeChange(theme==='light'?'dark':'light')} title={theme==='light'?'Switch to dark mode':'Switch to light mode'} aria-label={theme==='light'?'Switch to dark mode':'Switch to light mode'}>{theme==='light'?<Moon size={17}/>:<Sun size={17}/>}</button><button className={`icon-button notice-trigger ${notice?'selected':''}`} onClick={()=>setNotice(!notice)}><Bell size={18}/>{count>0&&<i>{count}</i>}</button><div className="top-user"><div className="profile-avatar">NI</div><div><b>Nidhi</b><small>Store manager</small></div></div></div></header>{search&&<div className="search-results"><span>QUICK NAVIGATION</span>{navItems.filter(([n])=>n.toLowerCase().includes(search.toLowerCase())).slice(0,5).map(([n,u,I])=><Link key={n} to={u} onClick={()=>setSearch('')}><I size={16}/>{n}<ArrowRight size={14}/></Link>)}</div>}<div className="content-area"><AnimatePresence mode="wait"><motion.div key={loc.pathname} variants={fade} initial="hidden" animate="show" exit={{opacity:0}}>{children}</motion.div></AnimatePresence></div>{notice&&<><button className="overlay-clear" onClick={()=>setNotice(false)}/><motion.aside className="notice-drawer" initial={{x:380}} animate={{x:0}} exit={{x:380}}><div className="drawer-head"><div><small>WORKSPACE UPDATES</small><h3>Notifications <span>{count}</span></h3></div><button className="icon-button" onClick={()=>setNotice(false)}><X size={18}/></button></div><div className="notice-actions"><button onClick={()=>setNotifications(ns=>ns.map(n=>({...n,unread:false})))}>Mark all as read</button><button onClick={()=>setNotifications([])}>Clear all</button></div><div className="notice-list">{notifications.map(n=><Link key={n.id} to={n.path} onClick={()=>{setNotifications(ns=>ns.map(x=>x.id===n.id?{...x,unread:false}:x));setNotice(false)}} className={`notice-item ${n.unread?'unread':''}`}><span className="notice-icon"><AlertTriangle size={17}/></span><span><b>{n.title}</b><small>{n.detail}</small><small className="notice-time">{n.time}</small></span>{n.unread&&<i/>}</Link>)}{!notifications.length&&<div className="empty-state">You're all caught up.</div>}</div></motion.aside></>}</main></div>}

function PageTitle({eyebrow,title,subtitle,action}:{eyebrow:string;title:string;subtitle:string;action?:React.ReactNode}){return <div className="page-title"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{action&&<div className="page-actions">{action}</div>}</div>}
const dateText=()=>new Intl.DateTimeFormat('en-IN',{weekday:'long',day:'2-digit',month:'long',year:'numeric'}).format(new Date());
const greeting=()=>{const h=new Date().getHours();return h<5?'Good Night':h<12?'Good Morning':h<17?'Good Afternoon':h<21?'Good Evening':'Good Night'};
function Dashboard({data,theme,loading,summary}:{data:Record<ModuleKey,Row[]>;theme:'light'|'dark';loading:boolean;summary:DashboardSummary|null}){
 const reduced=useReducedMotion();const addProductGlareRef=useGlareHover<HTMLAnchorElement>();const products=data.Products;const stock=summary?.units_in_stock??products.reduce((a,r)=>a+Number(r.quantity||0),0);const low=summary?.low_stock_count??products.filter(r=>Number(r.quantity)<15).length;const total=summary?Number(summary.sales_total):data.Sales.reduce((a,r)=>a+Number(r.total_amount||0),0);const inventoryValue=summary?Number(summary.inventory_value):products.reduce((a,r)=>a+Number(r.price)*Number(r.quantity),0);
 const [range,setRange]=useState<'7'|'30'>('7');const allTransactions=data['Stock Transactions'];const latestDate=allTransactions.reduce((latest,row)=>String(row.TransactionDate)>latest?String(row.TransactionDate):latest,'');const cutoffDate=latestDate?new Date(`${latestDate}T00:00:00Z`):new Date();cutoffDate.setUTCDate(cutoffDate.getUTCDate()-(range==='7'?6:29));const cutoff=cutoffDate.toISOString().slice(0,10);const movementRows=allTransactions.filter(row=>String(row.TransactionDate)>=cutoff);const buckets=new Map<string,{date:string;day:string;in:number;out:number}>();movementRows.forEach(row=>{const date=String(row.TransactionDate);const item=buckets.get(date)||{date,day:new Intl.DateTimeFormat('en-IN',{weekday:'short'}).format(new Date(`${date}T12:00:00`)),in:0,out:0};const side=String(row.TransactionType).toUpperCase()==='IN'?'in':'out';item[side]+=Number(row.Quantity||0);buckets.set(date,item)});const chart=[...buckets.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,row])=>row);
 const colors=['#2368d4','#e5a43a','#3f9a80','#8a73d6','#d66d5e','#6289ad','#73a78e','#9baac1'];const categories=data.Categories.map((category,index)=>{const id=Number(category.category_id);const value=products.filter(product=>Number(product.category_id)===id).reduce((sum,product)=>sum+Number(product.quantity||0),0);return {name:String(category.category_name),value,color:colors[index%colors.length],percent:stock?Math.round(value/stock*100):0}});const categoryChart=categories.filter(category=>category.value>0);
 return <div className="dashboard">{loading&&<div className="schema-banner" role="status">Loading inventory records from Django…</div>}{!loading&&products.length===0&&<div className="empty-state" role="status">No product records yet. Add a product to populate the dashboard.</div>}<AnimatedContent className="welcome-row"><div><div className="date-line"><span className="live-dot"/>{dateText()}</div><h1>{greeting()}, Nidhi<span className="greeting-mark">.</span></h1><p>Here's what's happening across your inventory today.</p></div><div className="welcome-actions"><button className="button button-outline" onClick={()=>window.print()}><Download size={15}/> Export overview</button><Link ref={addProductGlareRef} className="button button-blue glare-hover" to="/app/products"><Plus size={16}/> Add product</Link></div></AnimatedContent>
 <motion.div className="metric-grid" initial={reduced?false:'hidden'} animate="show" variants={{show:{transition:{staggerChildren:.1}}}}><Metric icon={Boxes} label="Inventory Value" value={money(inventoryValue)} note="Across catalog products" color="blue"/><Metric icon={ShoppingBag} label="Units in Stock" value={stock.toLocaleString('en-IN')} note="Current product quantities" color="green"/><Metric icon={Activity} label="Sales This Month" value={money(total)} note="Recorded sales total" color="amber"/><Metric icon={AlertTriangle} label="Needs Attention" value={String(low).padStart(2,'0')} note="Low or out of stock" color="red" link="/app/products"/></motion.div>
 <motion.section className="panel movement-panel" initial={reduced?false:{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{duration:.38,delay:.25}}><div className="panel-head"><div><small>INVENTORY FLOW</small><h3>Stock movement</h3></div><select aria-label="Stock movement date range" value={range} onChange={e=>setRange(e.target.value as '7'|'30')}><option value="7">Last 7 days</option><option value="30">Last 30 days</option></select></div><div className="chart-legend"><span><i className="legend-blue"/> Stock received</span><span><i className="legend-teal"/> Stock issued</span></div><div className="chart-box movement-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart} margin={{top:12,right:20,left:0,bottom:0}}><defs><linearGradient id="receivedFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2879ed" stopOpacity={.31}/><stop offset="100%" stopColor="#2879ed" stopOpacity={.015}/></linearGradient><linearGradient id="issuedFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2ca98a" stopOpacity={.24}/><stop offset="100%" stopColor="#2ca98a" stopOpacity={.01}/></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5"/><XAxis dataKey="day" axisLine={false} tickLine={false} tickMargin={12} tick={{fill:'var(--chart-label)',fontSize:13,fontWeight:600}}/><YAxis axisLine={false} tickLine={false} tickMargin={10} tick={{fill:'var(--chart-label)',fontSize:13}} width={54}/><Tooltip labelFormatter={(_,payload)=>payload?.[0]?.payload?.date??''} formatter={(value,name)=>[Number(value).toLocaleString('en-IN'),name==='in'?'Stock received':'Stock issued']} contentStyle={{backgroundColor:'var(--chart-tooltip-bg)',border:'1px solid var(--chart-grid)',borderRadius:8,boxShadow:'0 8px 24px #0b1b3020',fontSize:13}} labelStyle={{color:'var(--chart-tooltip-text)',fontWeight:700,marginBottom:5}} itemStyle={{color:'var(--chart-tooltip-text)'}}/><Area type="monotone" dataKey="in" name="Stock received" stroke="#2879ed" fill="url(#receivedFill)" strokeWidth={3} activeDot={{r:6,strokeWidth:2,stroke:'#fff'}} dot={{r:4,strokeWidth:2,stroke:'#2879ed',fill:'var(--chart-tooltip-bg)'}} isAnimationActive={!reduced} animationBegin={reduced?0:100} animationDuration={1000}/><Area type="monotone" dataKey="out" name="Stock issued" stroke="#2ca98a" fill="url(#issuedFill)" strokeWidth={3} activeDot={{r:6,strokeWidth:2,stroke:'#fff'}} dot={{r:4,strokeWidth:2,stroke:'#2ca98a',fill:'var(--chart-tooltip-bg)'}} isAnimationActive={!reduced} animationBegin={reduced?0:230} animationDuration={1050}/></AreaChart></ResponsiveContainer></div></motion.section>
 <motion.section className="panel composition-panel" initial={reduced?false:{opacity:0,y:16}} animate={{opacity:1,y:0}} transition={{duration:.42,delay:.38}}><div className="mix-title-row"><div><small>INVENTORY MIX</small><h3>Stock by category</h3></div><div className="mix-total"><b>{stock.toLocaleString('en-IN')}</b><span>units across {data.Categories.length} categories</span></div></div><div className="category-bars">{categories.map((category,index)=><motion.div className="category-row" key={category.name} title={`${category.name}: ${category.value.toLocaleString('en-IN')} units Ã‚Â· ${category.percent}%`} initial={reduced?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:.32,delay:reduced?0:.48+index*.07}}><div className="category-row-label"><span><i style={{background:category.color}}/>{category.name}</span><b>{category.value.toLocaleString('en-IN')} <small>units</small></b><strong>{category.percent}%</strong></div><div className="category-track"><motion.span initial={reduced?false:{width:0}} animate={{width:`${category.percent}%`}} transition={{duration:reduced?0:.85,delay:reduced?0:.55+index*.07,ease:[.22,.68,0,1]}} style={{background:category.color}}/></div></motion.div>)}</div></motion.section>
 <div className="lower-grid"><motion.section className="panel attention-panel" initial={reduced?false:{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{duration:.38,delay:.45}}><div className="panel-head"><div><small>TAKE A CLOSER LOOK</small><h3>Needs attention <span className="small-count">{low}</span></h3></div><Link className="text-link" to="/app/products">View all <ArrowRight size={14}/></Link></div><div className="attention-list">{products.filter(r=>Number(r.quantity)<15).slice(0,4).map(r=><div key={String(r.product_id)}><span className={`stock-dot ${Number(r.quantity)===0?'stock-out':''}`}/><div><b>{r.product_name}</b><small>SKU-{r.product_id} ? {r.quantity===0?'Out of stock':'Low stock'}</small></div><strong>{r.quantity} <small>units</small></strong><button title="View product" onClick={()=>location.href='/app/products'}><ArrowRight size={15}/></button></div>)}</div></motion.section><motion.section className="panel activity-panel" initial={reduced?false:{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{duration:.38,delay:.52}}><div className="panel-head"><div><small>RECENT ACTIVITY</small><h3>Latest transactions</h3></div><Link className="text-link" to="/app/stock-transactions">See all <ArrowRight size={14}/></Link></div><div className="activity-list">{data['Stock Transactions'].slice(0,4).map((r,i)=><div key={String(r.TransactionID)} className="table-row-enter" style={{animationDelay:`${i*45}ms`}}><span className={`activity-symbol ${i%2?'out':''}`}>{i%2?<ArrowUpRight size={15}/>:<ArrowDownRight size={15}/>}</span><div><b>{i%2?'Stock issued':'Stock received'}</b><small>Product #{r.ProductID} Ã‚Â· Warehouse #{r.WarehouseID}</small></div><span className={i%2?'text-amber':'text-green'}>{i%2?'-':'+'}{r.Quantity}</span><time>{r.TransactionDate}</time></div>)}</div></motion.section></div><div className="schema-banner"><ShieldCheck size={17}/><span>Inventory records are stored in the Django SQLite database.</span><Link to="/app/settings">Manage preferences <ArrowRight size={14}/></Link></div></div>
}
function CountValue({value}:{value:string}){const reduced=useReducedMotion();const match=value.match(/^([^\d]*)([\d,]+)(.*)$/);const target=match?Number(match[2].replaceAll(',','')):0;const [count,setCount]=useState(reduced||!match?target:0);useEffect(()=>{if(reduced||!match){setCount(target);return}let frame=0;const start=performance.now();const tick=(now:number)=>{const progress=Math.min(1,(now-start)/760);setCount(Math.round(target*(1-Math.pow(1-progress,3))));if(progress<1)frame=requestAnimationFrame(tick)};frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame)},[value,reduced]);return <>{match?`${match[1]}${match[2].length>1&&match[2].startsWith('0')?String(count).padStart(match[2].length,'0'):count.toLocaleString('en-IN')}${match[3]}`:value}</>}
function ModuleMetric({icon:Icon,value,label,tone}:{icon:any;value:React.ReactNode;label:string;tone:string}){const glareRef=useGlareHover<HTMLDivElement>();return <div ref={glareRef} className={`metric-card metric-${tone} module-stat-card glare-hover`}><span className="glare-surface" aria-hidden="true"/><div className="metric-top"><span className="metric-icon"><Icon size={19}/></span></div><small>{label}</small><b>{value}</b></div>}
function Metric({icon:Icon,label:heading,value,note,color,link}:{icon:any;label:string;value:string;note:string;color:string;link?:string}){const reduced=useReducedMotion();const glareRef=useGlareHover<HTMLAnchorElement>();return <motion.div className="metric-motion" variants={reduced?{}:{hidden:{opacity:0,y:18,filter:'blur(4px)'},show:{opacity:1,y:0,filter:'blur(0px)',transition:{duration:.42,ease:[.22,.68,0,1]}}}}><Link ref={glareRef} to={link||'#'} onClick={link?undefined:e=>e.preventDefault()} className={`metric-card metric-${color} glare-hover`}><span className="glare-surface" aria-hidden="true"/><div className="metric-top"><span className="metric-icon"><Icon size={21}/></span></div><small>{heading}</small><b><CountValue value={value}/></b><span className="metric-note">{note}</span></Link></motion.div>}

function ModulePage({data,setData,loading}:{data:Record<ModuleKey,Row[]>;setData:React.Dispatch<React.SetStateAction<Record<ModuleKey,Row[]>>>;loading:boolean}){
 const {pathname}=useLocation();
 const keyMap:Record<string,ModuleKey>={'products':'Products','categories':'Categories','suppliers':'Suppliers','customers':'Customers','employees':'Employees','dairy-products':'Dairy Products','purchase-items':'Purchase Items','sales':'Sales','sale-items':'Sale Items','payments':'Payments','warehouses':'Warehouses','stock-transactions':'Stock Transactions'};
 const key=keyMap[pathname.split('/').pop()||'']||'Products';
 const config=configs[key];
 const [query,setQuery]=useState(''),[status,setStatus]=useState('All statuses'),[page,setPage]=useState(1),[sort,setSort]=useState<{field:string;dir:1|-1}>({field:config.fields[0],dir:1}),[modal,setModal]=useState<Row|null|false>(false),[confirm,setConfirm]=useState<Row|null>(null),[actionError,setActionError]=useState(''),[saving,setSaving]=useState(false);
 const rows=data[key]||[];
 const filtered=useMemo(()=>rows.filter(r=>{
  if(!Object.values(r).join(' ').toLowerCase().includes(query.toLowerCase()))return false;
  if(status==='All statuses')return true;
  if(key==='Products'){
   const quantity=Number(r.quantity||0);
   if(status==='OUT')return quantity===0;
   if(status==='LOW')return quantity>0&&quantity<15;
  }
  return String(r.sale_status||r.Payment_Status||r.WarehouseStatus||r.status||r.TransactionType||'').toLowerCase()===status.toLowerCase();
 }).sort((a,b)=>String(a[sort.field]??'').localeCompare(String(b[sort.field]??''),undefined,{numeric:true,sensitivity:'base'})*sort.dir),[rows,query,status,sort,key]);
 const pages=Math.max(1,Math.ceil(filtered.length/8));
 const shown=filtered.slice((page-1)*8,page*8);
 const add=()=>setModal(null);
 const save=async(row:Row)=>{const id=config.id;setActionError('');setSaving(true);try{const saved=await saveInventoryRecord(key,row,modal?modal[id]:undefined);setData(d=>({...d,[key]:modal?d[key].map(r=>r[id]===modal[id]?saved:r):[saved,...d[key]]}));setModal(false)}catch(error){setActionError(error instanceof Error?error.message:'Unable to save this record.')}finally{setSaving(false)}};
 const remove=async()=>{if(!confirm)return;setActionError('');try{await deleteInventoryRecord(key,confirm[config.id]);setData(d=>({...d,[key]:d[key].filter(r=>r[config.id]!==confirm[config.id])}));setConfirm(null)}catch(error){setActionError(error instanceof Error?error.message:'Unable to delete this record.')}};
 const exportCsv=()=>downloadCsv(`${key.replaceAll(' ','-').toLowerCase()}.csv`,filtered);
 return <div className="module-page">
  <PageTitle eyebrow={`DATA / ${key.toUpperCase()}`} title={key} subtitle={config.description} action={<><button className="button button-outline" onClick={exportCsv}><Download size={15}/> Export CSV</button><button className="button button-blue" onClick={add}><Plus size={16}/> Add {key.replace(/s$/,'').toLowerCase()}</button></>}/>
  {actionError&&<div className="form-error" role="alert">{actionError}</div>}
  {(key==='Products'||key==='Dairy Products')&&<div className="module-mini-stats"><ModuleMetric icon={Boxes} value={rows.length} label="Total records" tone="blue"/><ModuleMetric icon={AlertTriangle} value={rows.filter(r=>Number(r.quantity)===0).length} label="Out of stock" tone="red"/><ModuleMetric icon={Activity} value={rows.filter(r=>Number(r.quantity)>0&&Number(r.quantity)<15).length} label="Low stock" tone="amber"/><ModuleMetric icon={Milk} value={key==='Dairy Products'?rows.filter(r=>String(r.Expiry_Date)<='2026-12-14').length:'Ã¢â‚¬â€'} label={key==='Dairy Products'?'Expiring soon':'GST fields follow schema'} tone="green"/></div>}
  <section className="panel table-panel"><div className="table-toolbar"><div className="table-search"><Search size={16}/><input value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} placeholder={`Search ${key.toLowerCase()}…`}/></div><div className="toolbar-controls"><label><SlidersHorizontal size={15}/><select value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option>All statuses</option>{key==='Products'&&<option>LOW</option>}<option>Active</option><option>Completed</option><option>Pending</option><option>Paid</option><option>Partial</option><option>Inactive</option><option>IN</option><option>OUT</option></select></label><span>{filtered.length} records</span></div></div>
   <div className="table-scroll"><table><thead><tr>{config.fields.slice(0,7).map(f=><th key={f}><button className="sort-heading" onClick={()=>setSort(s=>({field:f,dir:s.field===f&&s.dir===1?-1:1}))}>{label(f)} <span>{sort.field===f?(sort.dir===1?'â†â€˜':'â†â€œ'):'â†â€¢'}</span></button></th>)}<th className="actions-th">Actions</th></tr></thead><tbody>{shown.map((row,i)=><tr key={String(row[config.id])} className={`table-row-enter ${key==='Products'?(Number(row.quantity)===0?'stock-row-out':Number(row.quantity)<15?'stock-row-low':''):''}`} style={{animationDelay:`${i*35}ms`}}><td className="id-cell">{String(row[config.id])}</td>{config.fields.slice(1,7).map(f=><td key={f}>{renderCell(f,row[f])}</td>)}<td className="row-actions"><button title="Edit record" onClick={()=>setModal(row)}><Pencil size={15}/></button><button title="Delete record" onClick={()=>setConfirm(row)}><Trash2 size={15}/></button></td></tr>)}</tbody></table>{shown.length===0&&<div className="empty-state">{loading?<><b>Loading records…</b><span>Fetching the latest data from Django.</span></>:<><Search size={22}/><b>{rows.length?'No records found':'No records yet'}</b><span>{rows.length?'Try changing your search or filters.':'Add a record to get started.'}</span></>}</div>}</div>
   <div className="table-foot"><span>Showing <b>{filtered.length?((page-1)*8+1):0}Ã¢â‚¬â€œ{Math.min(page*8,filtered.length)}</b> of <b>{filtered.length}</b> records</span><div className="pagination"><button disabled={page<=1} onClick={()=>setPage(page-1)}><ChevronLeft size={15}/></button><span>{page} / {pages}</span><button disabled={page>=pages} onClick={()=>setPage(page+1)}><ChevronRight size={15}/></button></div></div>
  </section>
  {key==='Payments'&&<div className="schema-banner"><ShieldCheck size={17}/><span>SQL schema: Payments has no sale_id column.</span></div>}
  {modal!==false&&<RecordModal title={`${modal?'Edit':'Add'} ${key.replace(/s$/,'').toLowerCase()}`} config={{...config,autoId:['Categories','Suppliers','Purchase Items','Sales','Stock Transactions'].includes(key)}} initial={modal||undefined} onClose={()=>{setModal(false);setActionError('')}} onSave={save} error={actionError} saving={saving}/>}
  {confirm&&<div className="modal-backdrop"><div className="confirm-modal"><div className="confirm-icon"><Trash2/></div><h3>Delete this record?</h3><p>This will permanently delete the database record if no related records depend on it.</p>{actionError&&<div className="form-error" role="alert">{actionError}</div>}<div><button className="button button-outline" onClick={()=>{setConfirm(null);setActionError('')}}>Cancel</button><button className="button button-danger" onClick={()=>void remove()}>Delete record</button></div></div></div>}
 </div>;
}

function renderCell(f:string,v:unknown){if(f.toLowerCase().includes('price')||f.toLowerCase().includes('amount')||f.toLowerCase().includes('cost')||f.toLowerCase()==='salary'||f==='line_total')return money(v);if(f.toLowerCase().includes('status')||f==='TransactionType')return <span className={`status-badge ${String(v).toLowerCase()==='active'||String(v).toLowerCase()==='completed'||String(v).toLowerCase()==='paid'||String(v).toLowerCase()==='in'?'status-good':String(v).toLowerCase()==='pending'||String(v).toLowerCase()==='partial'||String(v).toLowerCase()==='out'?'status-warn':'status-neutral'}`}><i/>{String(v)}</span>;if(f.toLowerCase().includes('date'))return <span className="date-cell">{String(v)}</span>;return String(v??'Ã¢â‚¬â€')}
function RecordModal({title,config,initial,onClose,onSave,error,saving}:{title:string;config:{id:string;fields:string[];autoId?:boolean};initial?:Row;onClose:()=>void;onSave:(r:Row)=>Promise<void>;error:string;saving:boolean}){const [values,setValues]=useState<Row>(initial||Object.fromEntries(config.fields.map(field=>[field,field===config.id&&!config.autoId?Math.floor(10000+Math.random()*89999):''])));
 useEffect(()=>{if(!initial&&!config.autoId)setValues(value=>({...value,[config.id]:Math.floor(10000+Math.random()*89999)}))},[initial,config.autoId,config.id]);return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><form className="record-modal" onSubmit={e=>{e.preventDefault();void onSave(values)}}><div className="modal-head"><div><small>{config.autoId?'DATABASE GENERATED ID':'DATABASE RECORD'}</small><h3>{title}</h3></div><button type="button" className="icon-button" onClick={onClose}><X size={18}/></button></div><div className="modal-fields">{config.fields.map(field=><label key={field}>{label(field)}{field===config.id&&config.autoId?<input value={initial?String(values[field]??''):'Assigned on save'} disabled/>:<input type={field.toLowerCase().includes('date')?'date':field.toLowerCase().includes('email')?'email':'text'} value={field.toLowerCase().includes('date')?String(values[field]??'').slice(0,10):String(values[field]??'')} onChange={e=>setValues({...values,[field]:e.target.value})} required={field===config.id}/>}</label>)}</div>{error&&<div className="form-error" role="alert">{error}</div>}<div className="modal-foot"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-blue" disabled={saving}>{saving?'Saving…':<><Check size={15}/> Save record</>}</button></div></form></div>}

function Reports({data}:{data:Record<ModuleKey,Row[]>}){const [type,setType]=useState('Sales Report'),[q,setQ]=useState('');const map:Record<string,ModuleKey>={'Sales Report':'Sales','Inventory Report':'Products','Purchase Report':'Purchase Items','Stock Movement Report':'Stock Transactions','Supplier Report':'Suppliers','Payment Report':'Payments','Expiry Report':'Dairy Products'};const rows=data[map[type]].filter(r=>Object.values(r).join(' ').toLowerCase().includes(q.toLowerCase()));const total=rows.reduce((a,r)=>a+Number(r.total_amount||r.Payment_Amount||r.price||r.line_total||0),0);const downloadPdf=async()=>{const {jsPDF}=await import('jspdf');const doc=new jsPDF();doc.setFillColor(16,29,50);doc.rect(0,0,210,35,'F');doc.setTextColor(255,255,255);doc.setFontSize(18);doc.text('StockMate',15,17);doc.setFontSize(10);doc.text(type,15,27);doc.setTextColor(40,50,65);doc.text(`Generated ${dateText()}`,15,45);doc.text(`Records: ${rows.length}     Value summary: ${money(total)}`,15,54);doc.setFontSize(8);let y=69;for(const r of rows.slice(0,24)){const line=Object.values(r).slice(0,5).join('  |  ');doc.text(line.slice(0,110),15,y);y+=7;if(y>280){doc.addPage();y=18}}doc.save(`${type.toLowerCase().replaceAll(' ','-')}.pdf`)};return <div><PageTitle eyebrow="INSIGHTS / REPORTING" title="Reports" subtitle="A clearer view of sales, stock and operational activity." action={<><button className="button button-outline" onClick={()=>downloadCsv('stockmate-report.csv',rows)}><Download size={15}/> Download CSV</button><button className="button button-blue" onClick={downloadPdf}><FileBarChart size={15}/> Download PDF</button></>}/><div className="report-layout"><aside className="panel report-sidebar"><small>REPORT LIBRARY</small>{Object.keys(map).map(t=><button key={t} className={type===t?'active':''} onClick={()=>setType(t)}><FileBarChart size={16}/>{t}<ChevronRight size={14}/></button>)}</aside><section className="report-main"><div className="report-summary"><div><small>RECORDS IN VIEW</small><b>{rows.length}</b><span>Filtered results</span></div><div><small>VALUE SUMMARY</small><b>{money(total)}</b><span>Based on available fields</span></div><div><small>GENERATED ON</small><b className="report-date">{new Intl.DateTimeFormat('en-IN',{day:'2-digit',month:'short',year:'numeric'}).format(new Date())}</b><span>Local demo report</span></div></div><section className="panel report-table"><div className="report-table-head"><h3>{type}</h3><label><Search size={15}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search report"/></label></div><div className="table-scroll"><table><thead><tr>{(configs[map[type]].fields).slice(0,6).map(f=><th key={f}>{label(f)}</th>)}</tr></thead><tbody>{rows.slice(0,12).map((r,i)=><tr key={i}>{configs[map[type]].fields.slice(0,6).map(f=><td key={f}>{renderCell(f,r[f])}</td>)}</tr>)}</tbody></table></div></section><div className="schema-banner"><ShieldCheck size={17}/><span>Downloads use the current report selection and search filter.</span></div></section></div></div>}
function SettingsPage({onReset,theme,onThemeChange}:{onReset:()=>void;theme:'light'|'dark';onThemeChange:(theme:'light'|'dark')=>void}){const [saved,setSaved]=useState(false),[confirm,setConfirm]=useState(false);return <div><PageTitle eyebrow="PREFERENCES / WORKSPACE" title="Settings" subtitle="Manage appearance and browser-local workspace preferences."/><div className="settings-content"><div className="settings-layout"><section className="panel settings-card"><div className="settings-head"><span className="settings-icon"><UsersRound/></span><div><h3>Profile</h3><p>Signed-in workspace profile</p></div></div><div className="settings-profile"><div className="profile-avatar large">NI</div><div><b>Nidhi</b><span>Store manager</span></div><span className="status-badge status-good"><i/>Signed in</span></div></section><section className="panel settings-card"><div className="settings-head"><span className="settings-icon"><SlidersHorizontal/></span><div><h3>Preferences</h3><p>Theme and display toggles are stored in this browser.</p></div></div><label className="setting-row"><span><b>Interface theme</b><small>Choose a comfortable workspace appearance</small></span><select value={theme} onChange={e=>onThemeChange(e.target.value as 'light'|'dark')}><option value="light">Light</option><option value="dark">Dark</option></select></label><ToggleSetting title="Inventory alerts" desc="Show low stock and expiry reminders" initial/><ToggleSetting title="Sales updates" desc="Notify when a new sale is recorded" initial/><ToggleSetting title="Weekly digest" desc="A summary of activity each Monday"/><button className="button button-blue" onClick={()=>{setSaved(true);setTimeout(()=>setSaved(false),1800)}}>{saved?<><Check size={15}/> Preferences saved</>:'Save preferences'}</button></section><section className="panel reset-card"><div className="settings-head"><span className="settings-icon reset-icon"><RotateCcw/></span><div><h3>Reset offline fallback</h3><p>Restore the browser's fallback sample data. This does not reset or delete Django database records.</p></div></div><div className="reset-callout"><AlertTriangle size={16}/> Database-backed inventory is never deleted from this control.</div><button className="button button-outline" onClick={()=>setConfirm(true)}><RotateCcw size={15}/> Reset browser fallback</button></section></div><section className="panel about-settings"><div><span className="brand-mark"><Boxes size={20}/></span><div><b>StockMate</b><small>Inventory, in control.</small></div></div><span>Version 1.0.0 Ã‚Â· Django + SQLite</span><p>Inventory records are stored in Django. Theme and display preferences remain browser-local.</p></section></div>{confirm&&<div className="modal-backdrop"><div className="confirm-modal"><div className="confirm-icon"><RotateCcw/></div><h3>Reset browser fallback?</h3><p>Only browser fallback records will be replaced. Django database records are unaffected.</p><div><button className="button button-outline" onClick={()=>setConfirm(false)}>Keep fallback</button><button className="button button-danger" onClick={()=>{onReset();setConfirm(false)}}>Reset fallback</button></div></div></div>}</div>}
function ToggleSetting({title,desc,initial=false}:{title:string;desc:string;initial?:boolean}){const [value,setValue]=useState(initial);return <div className="setting-row"><span><b>{title}</b><small>{desc}</small></span><button role="switch" aria-checked={value} className={`switch ${value?'on':''}`} onClick={()=>setValue(!value)}><i/></button></div>}
function downloadCsv(filename:string,rows:Row[]){const keys=rows.length?Object.keys(rows[0]):[];const escape=(v:unknown)=>`"${String(v??'Ã¢â‚¬â€').replaceAll('"','""')}"`;const csv=[keys.map(escape).join(','),...rows.map(r=>keys.map(k=>escape(r[k])).join(','))].join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url)}

export default App;
