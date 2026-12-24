// 1) Paste your Supabase Project URL and publishable/anon key below.
const SUPABASE_URL = 'https://frmnmfhpsvjjdzwkwllj.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_lxDbZWuNNwdpr8amSXZqsA_Bh-p5689';

const configured = SUPABASE_URL.startsWith('https://') && !SUPABASE_URL.includes('YOUR_') && !SUPABASE_ANON_KEY.includes('YOUR_');
const db = configured && window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const $ = (id) => document.getElementById(id);
const timerDisplay = $('timerDisplay');
const ring = $('ringProgress');
const CIRCUMFERENCE = 2 * Math.PI * 108;
let user = null;
let sessions = [];
let startedAt = null;
let elapsedBeforeStart = 0;
let ticker = null;
let toastTimer = null;

$('todayLabel').textContent = new Intl.DateTimeFormat('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'}).format(new Date());
ring.style.strokeDasharray = CIRCUMFERENCE;
ring.style.strokeDashoffset = CIRCUMFERENCE;

function formatTime(seconds){const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=Math.floor(seconds%60);return [h,m,s].map(v=>String(v).padStart(2,'0')).join(':')}
function formatDuration(seconds){const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60);return h?`${h}h ${m}m`:`${m}m`}
function notify(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600)}
function setCloud(message,online=false){$('cloudStatus').innerHTML=`<i></i> ${message}`;$('cloudStatus').classList.toggle('online',online)}
function currentElapsed(){return elapsedBeforeStart+(startedAt?Math.max(0,Math.floor((Date.now()-startedAt)/1000)):0)}
function renderTimer(){const seconds=currentElapsed();timerDisplay.textContent=formatTime(seconds);$('timerCaption').textContent=startedAt?'FOCUS IN PROGRESS':seconds?'SESSION PAUSED':'READY WHEN YOU ARE';$('timerSub').textContent=startedAt?'Stay with this one task.':seconds?'Take a breath. Resume when ready.':'Your next hour starts here.';$('timerState').innerHTML=startedAt?'<i></i> Running':seconds?'<i></i> Paused':'<i></i> Ready';$('timerState').classList.toggle('running',!!startedAt);$('startBtn').textContent=startedAt?'Running…':seconds?'▶ Resume focus':'▶ Start focus';$('startBtn').disabled=!!startedAt;$('pauseBtn').disabled=!startedAt;ring.style.strokeDashoffset=CIRCUMFERENCE*(1-Math.min(seconds%3600,3600)/3600)}
function startTicker(){clearInterval(ticker);ticker=setInterval(renderTimer,250)}
function startTimer(){if(startedAt)return;startedAt=Date.now();renderTimer();startTicker()}
function pauseTimer(){if(!startedAt)return;elapsedBeforeStart=currentElapsed();startedAt=null;clearInterval(ticker);renderTimer()}
function resetTimer(){startedAt=null;elapsedBeforeStart=0;clearInterval(ticker);renderTimer()}
async function finishSession(){const duration=currentElapsed();if(duration<1){notify('Study for at least a second before saving.');return}if(!user){notify('Sign in first to save this session to the cloud.');return}const record={user_id:user.id,subject:$('subjectInput').value.trim()||'Study session',duration_seconds:duration,started_at:new Date(Date.now()-duration*1000).toISOString(),ended_at:new Date().toISOString()};const {error}=await db.from('study_sessions').insert(record);if(error){notify(`Could not save: ${error.message}`);return}resetTimer();await loadSessions();notify('Session saved to your study journal ✦')}

async function loadSessions(){if(!user)return;const {data,error}=await db.from('study_sessions').select('id,subject,duration_seconds,started_at,ended_at').order('ended_at',{ascending:false}).limit(200);if(error){notify('Could not load sessions. Check your database setup.');console.error(error);return}sessions=data||[];renderHistory();renderAnalytics()}
function renderHistory(){$('sessionCount').textContent=`${sessions.length} session${sessions.length===1?'':'s'}`;$('historyFootnote').textContent=user?'Your sessions are synced to your private cloud account.':'Sign in to sync your study history securely.';if(!sessions.length){$('historyBody').innerHTML='<tr><td colspan="4" class="empty-state">No sessions yet. Start your first focus session above.</td></tr>';return}$('historyBody').innerHTML=sessions.slice(0,12).map(s=>`<tr><td class="subject-cell"></td><td></td><td class="duration-cell"></td><td><button class="delete-btn" title="Delete session" aria-label="Delete session">×</button></td></tr>`).join('');[...$('historyBody').rows].forEach((row,i)=>{const s=sessions[i];row.cells[0].textContent=s.subject;row.cells[1].textContent=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric'}).format(new Date(s.ended_at));row.cells[2].textContent=formatDuration(s.duration_seconds);row.querySelector('button').addEventListener('click',()=>deleteSession(s.id))})}
async function deleteSession(id){if(!confirm('Delete this study session?'))return;const {error}=await db.from('study_sessions').delete().eq('id',id);if(error){notify('Could not delete session.');return}await loadSessions();notify('Session deleted.')}
function renderAnalytics(){const now=new Date();const days=[];for(let i=6;i>=0;i--){const d=new Date(now);d.setHours(0,0,0,0);d.setDate(d.getDate()-i);days.push(d)}const totals=days.map(day=>sessions.filter(s=>{const d=new Date(s.ended_at);return d.toDateString()===day.toDateString()}).reduce((sum,s)=>sum+s.duration_seconds,0));const total=totals.reduce((a,b)=>a+b,0);const count=sessions.filter(s=>Date.now()-new Date(s.ended_at).getTime()<7*86400000).length;$('weekHours').textContent=`${Math.floor(total/3600)}h ${Math.floor(total%3600/60)}m`;$('weekSessions').textContent=count;$('dailyAverage').textContent=`${Math.round(total/7/60)}m`;$('bestDay').textContent=Math.max(...totals)>0?new Intl.DateTimeFormat('en',{weekday:'short'}).format(days[totals.indexOf(Math.max(...totals))]):'—';$('chartTotal').textContent=`${(total/3600).toFixed(1)}h total`;const max=Math.max(...totals,3600);$('barChart').innerHTML=days.map((d,i)=>`<div class="bar-column"><div class="bar-track"><div class="bar-fill ${i===6?'today':''}" style="height:${Math.max(2,totals[i]/max*100)}%"></div></div><span class="bar-day">${new Intl.DateTimeFormat('en',{weekday:'short'}).format(d)}</span></div>`).join('')}

async function auth(action){if(!db){$('authMessage').textContent='Add your Supabase URL and key in script.js first.';return}const email=$('emailInput').value.trim(),password=$('passwordInput').value;if(!email||!password){$('authMessage').textContent='Enter your email and password.';return}$('authMessage').textContent='Please wait…';const result=action==='signup'?await db.auth.signUp({email,password}):await db.auth.signInWithPassword({email,password});if(result.error){$('authMessage').textContent=result.error.message;return}if(action==='signup'&&!result.data.session){$('authMessage').textContent='Account created. Check your email to confirm, then sign in.';return}user=result.data.user;updateAuthUI();await loadSessions();$('authMessage').textContent='';notify('You are signed in. Happy studying!')}
function updateAuthUI(){$('authCard').classList.toggle('hidden',!!user);$('signOutBtn').classList.toggle('hidden',!user);if(user)setCloud('Cloud synced',true);else setCloud(db?'Not signed in':'Local preview — cloud not configured',false)}

$('startBtn').addEventListener('click',startTimer);$('pauseBtn').addEventListener('click',pauseTimer);$('resetBtn').addEventListener('click',resetTimer);$('saveBtn').addEventListener('click',finishSession);$('signInBtn').addEventListener('click',()=>auth('signin'));$('signUpBtn').addEventListener('click',()=>auth('signup'));$('passwordInput').addEventListener('keydown',e=>{if(e.key==='Enter')auth('signin')});$('signOutBtn').addEventListener('click',async()=>{await db.auth.signOut();user=null;sessions=[];updateAuthUI();renderHistory();renderAnalytics();notify('Signed out.')});
// Save a running session with the pause button, then press it again to resume. Use Reset to discard.
// Ctrl/Cmd + Enter is an optional keyboard shortcut to save the current session.
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter')finishSession()});

(async function init(){renderTimer();renderAnalytics();if(!db){setCloud('Cloud not configured',false);return}setCloud('Connecting…');const {data:{session}}=await db.auth.getSession();user=session?.user||null;updateAuthUI();if(user)await loadSessions();db.auth.onAuthStateChange((_event,session)=>{user=session?.user||null;updateAuthUI();if(user)loadSessions();else{sessions=[];renderHistory();renderAnalytics()}})})();
