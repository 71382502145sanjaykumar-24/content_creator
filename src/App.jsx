import { useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowDownToLine, ArrowRight, BarChart3, BookOpen, CalendarDays, ChevronLeft, ChevronRight,
  Check, ChevronDown, CircleHelp, Clock3, FileText, FlaskConical, Gauge, Hash,
  LayoutDashboard, Lightbulb, LoaderCircle, LogOut, Menu, Moon, Plus, Search,
  Settings, ShieldCheck, Sparkles, Sun, Trash2, WandSparkles, X,
} from 'lucide-react';
import {
  createUserWithEmailAndPassword, GoogleAuthProvider, onAuthStateChanged, sendPasswordResetEmail,
  signInWithPopup, signInWithEmailAndPassword, signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection, doc, getDocs, query, serverTimestamp, setDoc, where, writeBatch,
} from 'firebase/firestore';
import { auth, db, firebaseConfigured } from './firebase.js';

const navItems = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard, group: 'Workspace' },
  { id: 'generator', label: 'Content generator', icon: WandSparkles, group: 'Workspace' },
  { id: 'keywords', label: 'Keyword research', icon: Hash, group: 'Workspace' },
  { id: 'seo', label: 'SEO analyzer', icon: Gauge, group: 'Workspace' },
  { id: 'reviewer', label: 'Quality reviewer', icon: ShieldCheck, group: 'Workspace' },
  { id: 'research', label: 'Research workspace', icon: FlaskConical, group: 'Workspace' },
  { id: 'repurpose', label: 'Repurpose content', icon: Sparkles, group: 'Workspace' },
  { id: 'calendar', label: 'Content calendar', icon: CalendarDays, group: 'Manage' },
  { id: 'saved', label: 'Saved articles', icon: BookOpen, group: 'Manage' },
  { id: 'settings', label: 'Settings & profile', icon: Settings, group: 'Manage' },
];
const emptyData = { generated_content: [], keyword_research: [], seo_reports: [], research_sources: [], content_calendar: [], activity_logs: [] };
const titles = Object.fromEntries(navItems.map(item => [item.id, item.label]));

function friendlyDate(value) {
  if (!value) return 'Just now';
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? 'Just now' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function ErrorNote({ children }) { return children ? <div className="notice error"><CircleHelp size={17} />{children}</div> : null; }
function Loading({ label = 'Working on it...' }) { return <span className="loading-label"><LoaderCircle size={16} className="spin" />{label}</span>; }

function AuthScreen({ onError, error }) {
  const [signup, setSignup] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  async function submit(event) {
    event.preventDefault();
    setBusy(true); onError('');
    try {
      if (resetMode) {
        await sendPasswordResetEmail(auth, values.email.trim());
        setResetSent(true);
      } else if (signup) {
        const credential = await createUserWithEmailAndPassword(auth, values.email.trim(), values.password);
        if (values.name.trim()) await updateProfile(credential.user, { displayName: values.name.trim() });
        await setDoc(doc(db, 'users', credential.user.uid), { uid: credential.user.uid, email: values.email.trim(), createdAt: serverTimestamp() });
        await setDoc(doc(db, 'user_profiles', credential.user.uid), { ownerUid: credential.user.uid, displayName: values.name.trim(), updatedAt: serverTimestamp() });
      } else {
        await signInWithEmailAndPassword(auth, values.email.trim(), values.password);
      }
    } catch (error) {
      if (resetMode) {
        const messages = {
          'auth/invalid-email': 'Enter a valid email address.',
          'auth/too-many-requests': 'Too many attempts. Please wait before requesting another reset email.',
          'auth/network-request-failed': 'Could not reach Firebase. Check your connection and try again.',
        };
        onError(messages[error.code] || 'We could not send the reset email right now. Please try again later.');
      } else {
        onError(error.message);
      }
    }
    finally { setBusy(false); }
  }
  async function continueWithGoogle() {
    setBusy(true);
    onError('');
    try {
      const credential = await signInWithPopup(auth, new GoogleAuthProvider());
      const displayName = credential.user.displayName || credential.user.email?.split('@')[0] || 'Creator';
      await Promise.all([
        setDoc(doc(db, 'users', credential.user.uid), {
          uid: credential.user.uid,
          email: credential.user.email || '',
          updatedAt: serverTimestamp(),
        }, { merge: true }),
        setDoc(doc(db, 'user_profiles', credential.user.uid), {
          ownerUid: credential.user.uid,
          displayName,
          updatedAt: serverTimestamp(),
        }, { merge: true }),
      ]);
    } catch (error) {
      const messages = {
        'auth/popup-closed-by-user': 'Google sign-in was cancelled. Try again when you’re ready.',
        'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow popups and try again.',
        'auth/unauthorized-domain': 'This site is not authorized for Google sign-in in Firebase Authentication settings.',
      };
      onError(messages[error.code] || error.message);
    } finally {
      setBusy(false);
    }
  }
  function showSignIn() {
    setSignup(false);
    setResetMode(false);
    setResetSent(false);
    onError('');
  }
  if (!firebaseConfigured) return <div className="setup-screen">
    <Brand />
    <div className="setup-card">
      <div className="icon-tile violet"><ShieldCheck size={24} /></div>
      <h1>Connect your Firebase project</h1>
      <p>Authentication and private content storage are powered by Firebase. Add your web app credentials to <code>.env</code> to get started.</p>
      <pre>VITE_FIREBASE_API_KEY=...{"\n"}VITE_FIREBASE_AUTH_DOMAIN=...{"\n"}VITE_FIREBASE_PROJECT_ID=...</pre>
      <p className="muted small">See the setup guide in README.md. Server credentials and AI keys belong in the server environment only.</p>
    </div>
  </div>;
  return <div className="auth-page">
    <div className="auth-aside">
      <Brand />
      <div className="auth-pitch">
        <div className="eyebrow"><span className="eyebrow-dot" /> YOUR AI CONTENT STUDIO</div>
        <h1>Ideas into impact.<br /><span>Without the busywork.</span></h1>
        <p>Research smarter, create with confidence, and turn every great idea into content that performs.</p>
        <div className="auth-proof"><div className="avatar-stack"><i>J</i><i>A</i><i>M</i><i>+</i></div><span>Made for teams that love good content</span></div>
      </div>
      <div className="auth-orb orb-one" /><div className="auth-orb orb-two" />
      <div className="auth-foot">ContentCraft AI <span>·</span> Create thoughtfully</div>
    </div>
    <div className="auth-main">
      <div className="auth-box">
        <div className="mobile-brand"><Brand /></div>
        <span className="kicker">{resetMode ? 'ACCOUNT RECOVERY' : signup ? 'GET STARTED' : 'WELCOME BACK'}</span>
        <h2>{resetSent ? 'Check your inbox' : resetMode ? 'Reset your password' : signup ? 'Create your account' : 'Sign in to your workspace'}</h2>
        <p className="muted">{resetSent ? `If an account exists for ${values.email.trim()}, Firebase has sent a password reset link. Check your inbox and spam folder.` : resetMode ? 'Enter the email address on your account and we’ll send a secure reset link.' : signup ? 'A better content workflow starts here.' : 'Your content studio is ready when you are.'}</p>
        <ErrorNote>{error}</ErrorNote>
        {resetSent ? <div className="reset-confirm-actions">
          <button className="button primary wide" onClick={() => { setResetSent(false); onError(''); }}><ArrowRight size={16} /> Resend reset link</button>
          <button className="auth-back-button" onClick={showSignIn}>Back to sign in</button>
        </div> : <form className="stack-form" onSubmit={submit}>
          {signup && <label>Your name<input autoComplete="name" required maxLength={80} value={values.name} onChange={event => setValues({ ...values, name: event.target.value })} placeholder="Alex Morgan" /></label>}
          <label>Email address<input type="email" autoComplete="email" required value={values.email} onChange={event => setValues({ ...values, email: event.target.value })} placeholder="you@company.com" /></label>
          {!signup && !resetMode && <button type="button" className="auth-forgot" onClick={() => { setResetMode(true); setResetSent(false); onError(''); }}>Forgot password?</button>}
          {!resetMode && <label>Password<input type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={6} required value={values.password} onChange={event => setValues({ ...values, password: event.target.value })} placeholder="At least 6 characters" /></label>}
          <button className="button primary wide" disabled={busy}>{busy ? <Loading label={resetMode ? 'Sending reset email...' : 'Please wait...'} /> : resetMode ? 'Send reset link' : signup ? 'Create account' : 'Sign in'}{!busy && <ArrowRight size={17} />}</button>
        </form>}
        {!resetMode && !resetSent && <>
          <div className="auth-divider"><span>or continue with</span></div>
          <button type="button" className="google-button" disabled={busy} onClick={continueWithGoogle}>
            {busy ? <Loading label="Connecting to Google..." /> : <><GoogleMark /> Continue with Google</>}
          </button>
        </>}
        {!resetMode && !resetSent ? <p className="auth-switch">{signup ? 'Already have an account?' : 'New to ContentCraft?'} <button onClick={() => { setSignup(!signup); onError(''); }}>{signup ? 'Sign in' : 'Create an account'}</button></p> : !resetSent && <button className="auth-back-button" onClick={showSignIn}>Back to sign in</button>}
        <div className="auth-secure"><ShieldCheck size={15} /> Your content is private and securely stored</div>
      </div>
    </div>
  </div>;
}

function GoogleMark() {
  return <svg className="google-mark" aria-hidden="true" viewBox="0 0 48 48">
    <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
    <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
    <path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z" />
    <path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z" />
  </svg>;
}

function Brand({ compact = false }) {
  return <div className={`brand ${compact ? 'brand-compact' : ''}`}><span className="brand-mark"><Sparkles size={18} /></span><span>contentcraft<span className="brand-ai">.ai</span></span></div>;
}

function App() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [page, setPage] = useState('dashboard');
  const [data, setData] = useState(emptyData);
  const [profile, setProfile] = useState({});
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [dark, setDark] = useState(localStorage.getItem('cc-theme') === 'dark');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [queryText, setQueryText] = useState('');
  const [authError, setAuthError] = useState('');
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return undefined;
    }
    return onAuthStateChanged(auth, next => { setUser(next); setAuthReady(true); });
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('cc-theme', dark ? 'dark' : 'light'); }, [dark]);
  useEffect(() => {
    if (!user || !db) return;
    let active = true;
    async function load() {
      try {
        const collections = Object.keys(emptyData);
        const results = await Promise.all(collections.map(name => getDocs(query(collection(db, name), where('ownerUid', '==', user.uid)))));
        if (!active) return;
        const next = Object.fromEntries(collections.map((name, index) => [name, results[index].docs.map(item => ({ id: item.id, ...item.data() }))]));
        setData(next);
        const profileSnapshot = await getDocs(query(collection(db, 'user_profiles'), where('ownerUid', '==', user.uid)));
        if (active && !profileSnapshot.empty) setProfile(profileSnapshot.docs[0].data());
      } catch (error) { if (active) setNotice(`Could not load your workspace: ${error.message}`); }
    }
    load();
    return () => { active = false; };
  }, [user]);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  const displayName = profile.displayName || user?.displayName || user?.email?.split('@')[0] || 'Creator';
  async function reloadData() {
    const collections = Object.keys(emptyData);
    const results = await Promise.all(collections.map(name => getDocs(query(collection(db, name), where('ownerUid', '==', user.uid)))));
    setData(Object.fromEntries(collections.map((name, index) => [name, results[index].docs.map(item => ({ id: item.id, ...item.data() }))])));
  }
  async function requestAI(path, body) {
    const token = await user.getIdToken();
    const response = await fetch(`/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'The AI request failed.');
    return result;
  }
  async function saveRecord(collectionName, payload, id = null) {
    const value = { ...payload, ownerUid: user.uid, updatedAt: serverTimestamp() };
    const batch = writeBatch(db);
    const record = id ? doc(db, collectionName, id) : doc(collection(db, collectionName));
    batch.set(record, id ? value : { ...value, createdAt: serverTimestamp() }, { merge: Boolean(id) });
    const activity = doc(collection(db, 'activity_logs'));
    batch.set(activity, {
      ownerUid: user.uid,
      action: id ? 'updated' : 'created',
      collection: collectionName,
      title: payload.title || payload.primaryKeyword || payload.topic || 'Workspace item',
      targetId: record.id,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    await reloadData();
  }
  async function removeRecord(collectionName, id) {
    const batch = writeBatch(db);
    batch.delete(doc(db, collectionName, id));
    const activity = doc(collection(db, 'activity_logs'));
    batch.set(activity, { ownerUid: user.uid, action: 'deleted', collection: collectionName, targetId: id, createdAt: serverTimestamp() });
    await batch.commit();
    await reloadData();
    setNotice('Item deleted.');
  }
  async function perform(task, successMessage) {
    setBusy(true); setNotice('');
    try { await task(); if (successMessage) setNotice(successMessage); return true; }
    catch (error) { setNotice(error.message || 'Something went wrong. Please try again.'); return false; }
    finally { setBusy(false); }
  }
  function navigate(id) { setPage(id); setSidebarOpen(false); setQueryText(''); }
  if (!authReady) return <div className="boot-screen"><Brand /><Loading label="Opening your workspace..." /></div>;
  if (!user) {
    return <AuthScreen onError={setAuthError} error={authError} />;
  }
  const contentProps = { data, user, displayName, profile, setProfile, busy, perform, requestAI, saveRecord, removeRecord, reloadData, setNotice, setPage, queryText, setQueryText };
  return <div className="app-shell">
    {sidebarOpen && <button className="mobile-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
    <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-top"><Brand /><button className="icon-button mobile-close" aria-label="Close menu" onClick={() => setSidebarOpen(false)}><X size={18} /></button></div>
      <div className="workspace-switch"><span className="workspace-avatar">{displayName.slice(0, 1).toUpperCase()}</span><div><b>{profile.workspaceName || 'My workspace'}</b><span>Personal plan</span></div><ChevronDown size={15} /></div>
      {['Workspace', 'Manage'].map(group => <div className="nav-group" key={group}><span className="nav-heading">{group}</span>{navItems.filter(item => item.group === group).map(item => {
        const Icon = item.icon;
        return <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)}><Icon size={18} strokeWidth={1.8} /><span>{item.label}</span>{item.id === 'calendar' && data.content_calendar.filter(entry => entry.status === 'Scheduled').length > 0 && <span className="nav-count">{data.content_calendar.filter(entry => entry.status === 'Scheduled').length}</span>}</button>;
      })}</div>)}
      <div className="sidebar-bottom">
        <div className="sidebar-tip"><div className="tip-icon"><Lightbulb size={16} /></div><b>A little more signal</b><p>Connect real search data to ground your content strategy.</p><button onClick={() => navigate('settings')}>Explore integrations <ArrowRight size={13} /></button></div>
        <div className="user-row"><span className="user-avatar">{displayName.slice(0, 1).toUpperCase()}</span><div className="user-info"><b>{displayName}</b><span>{user.email}</span></div><button className="icon-button" title="Sign out" onClick={() => signOut(auth)}><LogOut size={17} /></button></div>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="icon-button menu-button" aria-label="Open menu" onClick={() => setSidebarOpen(true)}><Menu size={20} /></button><div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><b>{titles[page]}</b></div></div><div className="topbar-actions"><div className="system-status"><span /> All systems operational</div><button className="icon-button theme-toggle" aria-label="Toggle theme" onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button><button className="top-avatar" title={displayName}>{displayName.slice(0, 1).toUpperCase()}</button></div></header>
      <div className="page-scroll"><div className="page-container">
        {notice && <div className={`toast ${notice.startsWith('Could not') || notice.includes('failed') || notice.includes('required') || notice.includes('configured') || notice.includes('timed out') ? 'toast-error' : ''}`} role="status">{notice}<button className="icon-button" onClick={() => setNotice('')} aria-label="Dismiss"><X size={15} /></button></div>}
        {page === 'dashboard' && <Dashboard {...contentProps} />}
        {page === 'generator' && <Generator {...contentProps} />}
        {page === 'keywords' && <KeywordResearch {...contentProps} />}
        {page === 'seo' && <SEOAnalyzer {...contentProps} />}
        {page === 'reviewer' && <QualityReview {...contentProps} />}
        {page === 'research' && <Research {...contentProps} />}
        {page === 'repurpose' && <Repurpose {...contentProps} />}
        {page === 'calendar' && <Calendar {...contentProps} />}
        {page === 'saved' && <SavedArticles {...contentProps} />}
        {page === 'settings' && <SettingsPage {...contentProps} />}
      </div></div>
    </main>
  </div>;
}

function PageHeader({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="kicker">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}
function Dashboard({ data, displayName, setPage }) {
  const scheduled = data.content_calendar.filter(item => item.status === 'Scheduled');
  const latest = [...data.generated_content].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)).slice(0, 4);
  const averageScore = data.seo_reports.length ? Math.round(data.seo_reports.reduce((sum, item) => sum + (Number(item.score) || 0), 0) / data.seo_reports.length) : null;
  return <>
    <PageHeader eyebrow="YOUR CONTENT STUDIO" title={`Good ${getGreeting()}, ${displayName.split(' ')[0]}`} description="A clear view of your content work, research, and what's coming up next." action={<button className="button primary" onClick={() => setPage('generator')}><Plus size={17} /> Create content</button>} />
    <section className="welcome-banner"><div className="welcome-copy"><span className="welcome-label"><Sparkles size={14} /> YOUR NEXT BIG IDEA STARTS HERE</span><h2>Make something<br />worth <span>reading.</span></h2><p>From a rough idea to a thoughtful, search-ready story — all in one place.</p><button className="button banner-button" onClick={() => setPage('generator')}>Start creating <ArrowRight size={16} /></button></div><div className="welcome-art" aria-hidden="true"><div className="art-glow" /><div className="art-card art-card-back"><span>CONTENT BRIEF</span><div /><i /><i /></div><div className="art-card art-card-front"><span><Sparkles size={14} /> CONTENTCRAFT STUDIO</span><div className="art-line wide" /><div className="art-line" /><div className="art-block" /><div className="art-pills"><i /><i /><i /></div></div><div className="art-orbit orbit-a" /><div className="art-orbit orbit-b" /><div className="art-star star-a">✳</div><div className="art-star star-b">✦</div></div><div className="banner-index">01 <span>/ 04</span></div></section>
    <section className="stats-grid">
      <StatCard label="Articles created" value={data.generated_content.length} caption="Your published ideas start here" icon={FileText} color="lavender" />
      <StatCard label="Keywords explored" value={data.keyword_research.length} caption="Research briefs saved" icon={Hash} color="mint" />
      <StatCard label="Average SEO score" value={averageScore == null ? '—' : `${averageScore}`} caption={averageScore == null ? 'Analyze content to get started' : `${data.seo_reports.length} reports analyzed`} icon={Gauge} color="peach" />
      <StatCard label="Scheduled posts" value={scheduled.length} caption="On your content calendar" icon={CalendarDays} color="blue" />
    </section>
    <div className="dashboard-lower">
      <section className="panel recent-panel"><div className="panel-heading"><div><span className="section-label">RECENT WORK</span><h3>Latest content</h3></div><button className="text-button" onClick={() => setPage('saved')}>View all <ArrowRight size={14} /></button></div>
        {latest.length ? <div className="recent-list">{latest.map(item => <article className="recent-item" key={item.id}><div className="recent-icon"><FileText size={17} /></div><div className="recent-title"><b>{item.title || 'Untitled draft'}</b><span>{item.format || 'Article'} <i>·</i> {friendlyDate(item.createdAt)}</span></div><span className="status-pill status-draft">Draft</span><ArrowRight size={15} className="recent-arrow" /></article>)}</div> : <EmptyState icon={BookOpen} title="Your next great piece belongs here" text="Create a draft and it will show up in your recent work." action="Create your first article" onClick={() => setPage('generator')} />}
      </section>
      <section className="panel schedule-panel"><div className="panel-heading"><div><span className="section-label">WHAT'S NEXT</span><h3>Coming up</h3></div><button className="icon-button" onClick={() => setPage('calendar')} aria-label="Open calendar"><ArrowRight size={17} /></button></div>
        {scheduled.length ? <div className="upcoming-list">{scheduled.slice(0, 4).map(entry => <div className="upcoming-item" key={entry.id}><div className="upcoming-date"><b>{calendarDay(entry.date)}</b><span>{calendarMonth(entry.date)}</span></div><div><b>{entry.title}</b><span>{entry.platform || 'Content'} <i>·</i> {entry.date || 'Date not set'}</span></div></div>)}</div> : <EmptyState icon={Clock3} title="A clear calendar" text="Plan your next post and keep the momentum going." action="Plan content" onClick={() => setPage('calendar')} />}
      </section>
    </div>
    <section className="panel activity-panel"><div className="panel-heading"><div><span className="section-label">YOUR WORKSPACE, IN MOTION</span><h3>Recent activity</h3></div><Activity size={17} className="activity-heading-icon" /></div>
      {data.activity_logs.length ? <div className="activity-list">{[...data.activity_logs].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)).slice(0, 4).map(item => <div className="activity-row" key={item.id}><span className="activity-dot" /><span><b>{item.action === 'deleted' ? 'Removed' : item.action === 'updated' ? 'Updated' : 'Created'}</b> {item.title || 'a workspace item'}</span><time>{friendlyDate(item.createdAt)}</time></div>)}</div> : <p className="subtle-copy activity-empty">Your creation, edits, and planning activity will show up here.</p>}
    </section>
    <section className="quick-tools"><div className="quick-title"><span className="section-label">PICK UP WHERE YOU NEED</span><h3>Your creative toolkit</h3></div><div className="tool-cards">{[
      ['keywords', 'Discover search intent', 'Turn a topic into a thoughtful keyword brief.', Hash, 'tool-lilac'],
      ['seo', 'Fine-tune your SEO', 'Make your next article easier to find.', Gauge, 'tool-mint'],
      ['research', 'Find the real story', 'Ground your writing in trustworthy sources.', FlaskConical, 'tool-peach'],
      ['reviewer', 'Give the draft a second look', 'Review clarity, claims, and audience fit.', ShieldCheck, 'tool-lilac'],
    ].map(([id, title, text, Icon, color]) => <button className="tool-card" key={id} onClick={() => setPage(id)}><span className={`tool-icon ${color}`}><Icon size={19} /></span><span><b>{title}</b><i>{text}</i></span><ArrowRight size={16} /></button>)}</div></section>
    <div className="dashboard-footnote"><ShieldCheck size={14} /> Content and workspace data are private to your account. Analytics stay blank until connected to a real data source.</div>
  </>;
}
function getGreeting() { const hour = new Date().getHours(); return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'; }
function StatCard({ label, value, caption, icon: Icon, color }) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><span className={`stat-icon ${color}`}><Icon size={17} /></span></div><b className="stat-value">{value}</b><span className="stat-caption">{caption}</span></div>; }
function EmptyState({ icon: Icon, title, text, action, onClick }) { return <div className="empty-state"><span className="empty-icon"><Icon size={20} /></span><b>{title}</b><p>{text}</p>{action && <button className="text-button" onClick={onClick}>{action} <ArrowRight size={14} /></button>}</div>; }
function getCollection(data, name) { return data[name] || []; }
function saveButtonLabel(busy, label = 'Save to workspace') { return busy ? <Loading label="Saving..." /> : <><Check size={16} />{label}</>; }
function CopyButton({ value }) { const [copied, setCopied] = useState(false); return <button className="button secondary small-button" onClick={async () => { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? <Check size={15} /> : <ArrowDownToLine size={15} />}{copied ? 'Copied' : 'Copy'}</button>; }
function SaveContentButton({ content, title, format, saveRecord, busy }) { return <button className="button secondary" disabled={busy || !content.trim()} onClick={() => saveRecord('generated_content', { title: title || 'Untitled draft', content, format })}>{saveButtonLabel(busy)}</button>; }

function Generator(props) {
  const { busy, perform, requestAI, saveRecord } = props;
  const [form, setForm] = useState({ topic: '', format: 'Blog article', tone: 'Professional', length: 'Medium', audience: '' });
  const [result, setResult] = useState(null);
  async function generate(event) { event.preventDefault(); await perform(async () => setResult(await requestAI('generate', form))); }
  return <>
    <PageHeader eyebrow="CREATE WITH INTENTION" title="Content generator" description="Build a thoughtful first draft, then shape it into something uniquely yours." />
    <div className="workspace-grid">
      <section className="panel form-panel"><div className="panel-heading"><div><span className="section-label">THE CREATIVE BRIEF</span><h3>What are we making?</h3></div><span className="step-badge">01</span></div>
        <form className="stack-form" onSubmit={generate}>
          <label>Topic or working title<textarea required minLength={3} maxLength={500} rows="3" value={form.topic} onChange={event => setForm({ ...form, topic: event.target.value })} placeholder="e.g. A practical guide to building a more sustainable morning routine" /></label>
          <div className="field-row"><label>Content format<select value={form.format} onChange={event => setForm({ ...form, format: event.target.value })}>{['Blog article', 'Website landing page', 'LinkedIn post', 'Instagram caption', 'Facebook post', 'YouTube title & description'].map(item => <option key={item}>{item}</option>)}</select></label><label>Writing tone<select value={form.tone} onChange={event => setForm({ ...form, tone: event.target.value })}>{['Professional', 'Friendly', 'Educational', 'Creative', 'Informative'].map(item => <option key={item}>{item}</option>)}</select></label></div>
          <div className="field-row"><label>Draft length<select value={form.length} onChange={event => setForm({ ...form, length: event.target.value })}>{['Short', 'Medium', 'Long'].map(item => <option key={item}>{item}</option>)}</select></label><label>Who are you writing for?<input maxLength={250} value={form.audience} onChange={event => setForm({ ...form, audience: event.target.value })} placeholder="e.g. First-time founders" /></label></div>
          <div className="form-note"><ShieldCheck size={15} /> Your draft is private until you choose to save or share it.</div>
          <button className="button primary wide" disabled={busy || form.topic.trim().length < 3}>{busy ? <Loading label="Creating your first draft..." /> : <><Sparkles size={17} /> Generate a first draft <ArrowRight size={16} /></>}</button>
        </form>
      </section>
      <section className={`panel result-panel ${result ? 'has-result' : ''}`}>
        {result ? <><div className="result-toolbar"><div><span className="section-label">YOUR FIRST DRAFT</span><div className="result-meta">{form.format} <i>·</i> {form.tone} tone</div></div><div className="toolbar-actions"><CopyButton value={`${result.title}\n\n${result.content}`} /></div></div>
          <input className="result-title-input" aria-label="Draft title" value={result.title || ''} onChange={event => setResult({ ...result, title: event.target.value })} />
          {result.metaDescription && <p className="meta-preview">{result.metaDescription}</p>}
          <textarea className="result-editor" aria-label="Edit generated content" value={result.content || ''} onChange={event => setResult({ ...result, content: event.target.value })} rows="18" />
          <div className="result-footer"><span>{(result.content || '').trim().split(/\s+/).filter(Boolean).length} words <i>·</i> Editable draft</span><SaveContentButton content={result.content || ''} title={result.title} format={form.format} saveRecord={saveRecord} busy={busy} /></div>
        </> : <EmptyState icon={Sparkles} title="Your blank page, with a plan" text="Add a few details to your creative brief. Your draft will be yours to edit, refine, and save." />}
      </section>
    </div>
  </>;
}

function KeywordResearch({ busy, perform, requestAI, saveRecord, data }) {
  const [topic, setTopic] = useState('');
  const [result, setResult] = useState(null);
  async function research(event) { event.preventDefault(); await perform(async () => setResult(await requestAI('keywords', { topic }))); }
  return <>
    <PageHeader eyebrow="SEARCH WITH INTENTION" title="Keyword research" description="Explore search intent and useful phrases. Suggestions are AI-generated—not measured search-volume data." />
    <section className="panel research-form-panel"><form onSubmit={research} className="research-input-row"><div className="field-grow"><label htmlFor="keyword-topic">A topic, product, or audience need</label><div className="input-with-icon"><Search size={17} /><input id="keyword-topic" required minLength={2} maxLength={500} value={topic} onChange={event => setTopic(event.target.value)} placeholder="e.g. mindful productivity for remote teams" /></div></div><button className="button primary" disabled={busy || topic.trim().length < 2}>{busy ? <Loading label="Exploring..." /> : <><Sparkles size={16} /> Explore keywords</>}</button></form></section>
    {result ? <div className="results-stack">
      <section className="keyword-highlight"><div><span className="section-label">PRIMARY KEYWORD</span><h2>{result.primaryKeyword}</h2><span className="intent-chip">Suggested focus</span></div><div className="keyword-highlight-mark"><Hash size={26} /></div></section>
      <div className="keyword-columns"><KeywordCard title="Secondary keywords" icon={Hash} items={result.secondaryKeywords} /><KeywordCard title="Long-tail keywords" icon={Search} items={result.longTailKeywords} /><KeywordCard title="Related search phrases" icon={Activity} items={result.relatedPhrases} /></div>
      <section className="panel"><div className="panel-heading"><div><span className="section-label">WHY PEOPLE SEARCH</span><h3>Search intent groups</h3></div></div><div className="intent-grid">{(result.intentGroups || []).map(group => <div className="intent-card" key={group.intent}><span>{group.intent}</span><div>{(group.keywords || []).map(word => <i key={word}>{word}</i>)}</div></div>)}</div></section>
      <div className="result-actions"><div className="honesty-note"><ShieldCheck size={16} /><span>{result.dataNote || 'AI-generated keyword ideas only. Search volumes and competition were not measured.'}</span></div><button className="button secondary" disabled={busy} onClick={() => perform(() => saveRecord('keyword_research', { topic, ...result }), 'Keyword brief saved.')}>{saveButtonLabel(busy, 'Save keyword brief')}</button></div>
    </div> : <section className="panel history-panel"><div className="panel-heading"><div><span className="section-label">YOUR RESEARCH</span><h3>Saved keyword briefs</h3></div></div>{data.keyword_research.length ? <div className="saved-briefs">{data.keyword_research.slice(0, 5).map(item => <div className="brief-row" key={item.id}><span className="brief-icon"><Hash size={17} /></span><div><b>{item.primaryKeyword || item.topic}</b><span>{item.topic} <i>·</i> {friendlyDate(item.createdAt)}</span></div></div>)}</div> : <p className="subtle-copy">Research a topic above to discover relevant phrases and intent groups.</p>}</section>}
  </>;
}
function KeywordCard({ title, icon: Icon, items = [] }) { return <section className="panel keyword-card"><div className="keyword-card-title"><span><Icon size={16} /></span><h3>{title}</h3></div><div className="keyword-tags">{items?.length ? items.map(item => <span key={item}>{item}</span>) : <i>No suggestions yet</i>}</div></section>; }

function SEOAnalyzer({ busy, perform, requestAI, saveRecord, data }) {
  const [content, setContent] = useState('');
  const [keyword, setKeyword] = useState('');
  const [result, setResult] = useState(null);
  async function analyze(event) { event.preventDefault(); await perform(async () => setResult(await requestAI('seo', { content, keyword }))); }
  return <>
    <PageHeader eyebrow="MAKE IT EASIER TO FIND" title="SEO analyzer" description="Get a practical on-page review—not a promise of rankings. Scores are heuristic and never use made-up metrics." />
    <div className="seo-layout"><section className="panel seo-input-panel"><div className="panel-heading"><div><span className="section-label">CONTENT REVIEW</span><h3>Bring a draft to the table</h3></div></div><form className="stack-form" onSubmit={analyze}><label>Target keyword <span className="optional">Optional</span><input maxLength={200} value={keyword} onChange={event => setKeyword(event.target.value)} placeholder="e.g. sustainable morning routine" /></label><label>Article or page content<textarea required minLength={40} maxLength={12000} rows="13" value={content} onChange={event => setContent(event.target.value)} placeholder="Paste your content here. We’ll review structure, keyword placement, and clarity." /></label><div className="character-count">{content.length.toLocaleString()} / 12,000 characters</div><button className="button primary wide" disabled={busy || content.trim().length < 40}>{busy ? <Loading label="Reviewing the details..." /> : <><Gauge size={17} /> Analyze content</>}</button></form></section>
      <section className="panel seo-result-panel">{result ? <>
        <div className="panel-heading"><div><span className="section-label">YOUR SEO SNAPSHOT</span><h3>Room to improve, made clear</h3></div></div>
        <div className="score-row"><div className="score-circle" style={{ '--score': `${Math.max(0, Math.min(100, result.score || 0))}%` }}><div><b>{result.score}</b><span>/100</span></div></div><div><b>On-page quality</b><p>{result.scoreNote || 'A directional assessment, not a ranking prediction.'}</p></div></div>
        <div className="seo-suggestions">
          <div><span className="section-label">SEARCH PREVIEW</span><h4>{result.title}</h4><p>{result.metaDescription}</p><code>yoursite.com/{result.slug}</code></div>
          <SuggestionList title="Recommendations" items={result.recommendations} />
          <div className="panel-heading mini-heading"><div><span className="section-label">HEADING STRUCTURE</span></div></div>
          <div className="heading-list">{(result.headings || []).map((heading, index) => <div key={`${heading.level}-${index}`} className={`heading-level ${heading.level.toLowerCase()}`}><b>{heading.level}</b><span>{heading.text}</span></div>)}</div>
          <SuggestionList title="Keyword placement" items={(result.keywordPlacement || []).map(item => `${item.location} — ${item.status}: ${item.suggestion}`)} />
          <LinkSuggestions internal={result.internalLinks} external={result.externalLinks} />
          <FAQList items={result.faqs} />
          <div className="honesty-note"><ShieldCheck size={15} />Suggested links are topics and source types, not verified URLs.</div>
          <button className="button secondary" disabled={busy} onClick={() => perform(() => saveRecord('seo_reports', { keyword, score: result.score, result }), 'SEO report saved.')}>{saveButtonLabel(busy, 'Save SEO report')}</button>
        </div>
      </> : <EmptyState icon={Gauge} title="Clarity before checklists" text="Paste your draft to get a readable, actionable review with no fabricated search data." />}</section></div>
      {data.seo_reports.length > 0 && <p className="subtle-copy report-history"><BarChart3 size={16} /> {data.seo_reports.length} saved SEO report{data.seo_reports.length === 1 ? '' : 's'} in your workspace.</p>}
    </>;
}
function SuggestionList({ title, items = [] }) { return <div className="suggestion-list"><span className="section-label">{title.toUpperCase()}</span>{items?.length ? items.map((item, index) => <div key={`${index}-${item}`}><span className="check-dot"><Check size={12} /></span><p>{item}</p></div>) : <p className="subtle-copy">No suggestions returned.</p>}</div>; }
function FAQList({ items = [] }) { return <div className="suggestion-list"><span className="section-label">FAQ IDEAS</span>{items?.length ? items.map(item => <div key={item.question}><span className="faq-mark">?</span><p><b>{item.question}</b><br />{item.answer}</p></div>) : <p className="subtle-copy">No FAQ suggestions returned.</p>}</div>; }
function LinkSuggestions({ internal = [], external = [] }) { return <div className="link-suggestions"><span className="section-label">LINKING OPPORTUNITIES</span><div className="link-suggestion-columns"><SuggestionList title="Internal link topics" items={internal} /><SuggestionList title="External source types" items={external} /></div><p className="subtle-copy">These are suggestions, not verified URLs. Add links only after checking the destination.</p></div>; }

function QualityReview({ busy, perform, requestAI, saveRecord }) {
  const [content, setContent] = useState('');
  const [audience, setAudience] = useState('');
  const [result, setResult] = useState(null);
  async function review(event) { event.preventDefault(); await perform(async () => setResult(await requestAI('review', { content, audience }))); }
  return <>
    <PageHeader eyebrow="A THOUGHTFUL SECOND LOOK" title="Quality reviewer" description="Review readability, repetition, grammar, claim support, and audience fit. This does not run plagiarism detection." />
    <div className="seo-layout"><section className="panel seo-input-panel"><div className="panel-heading"><div><span className="section-label">REVIEW BRIEF</span><h3>Give your draft a read-through</h3></div></div><form className="stack-form" onSubmit={review}><label>Target audience<input maxLength={250} value={audience} onChange={event => setAudience(event.target.value)} placeholder="e.g. Small business owners" /></label><label>Content to review<textarea required minLength={40} maxLength={12000} rows="15" value={content} onChange={event => setContent(event.target.value)} placeholder="Paste an editable draft here for a careful review." /></label><div className="character-count">{content.length.toLocaleString()} / 12,000 characters</div><button className="button primary wide" disabled={busy || content.trim().length < 40}>{busy ? <Loading label="Reading your draft..." /> : <><ShieldCheck size={17} /> Review content</>}</button></form></section>
      <section className="panel seo-result-panel">{result ? <><div className="panel-heading"><div><span className="section-label">REVIEW NOTES</span><h3>Helpful, not prescriptive</h3></div><span className={`readability-chip readability-${(result.readability || 'moderate').toLowerCase()}`}>{result.readability || 'Moderate'} reading</span></div><div className="score-row"><div className="score-circle" style={{ '--score': `${Math.max(0, Math.min(100, result.audienceFit || 0))}%` }}><div><b>{result.audienceFit}</b><span>/100 fit</span></div></div><div><b>Audience fit</b><p>A directional estimate based on the audience you provided.</p></div></div><div className="review-section"><SuggestionList title="Repetitive phrases" items={result.repetitivePhrases} /><SuggestionList title="Claims to verify" items={result.unsupportedClaims} /><SuggestionList title="Grammar and clarity" items={result.grammarNotes} /><SuggestionList title="Ways to strengthen this draft" items={result.improvements} /></div><div className="originality-note"><ShieldCheck size={15} /><span>{result.originalityNote || 'Originality was not checked against external sources.'}</span></div><button className="button secondary" disabled={busy} onClick={() => perform(() => saveRecord('seo_reports', { type: 'quality-review', score: result.audienceFit, result }), 'Review notes saved.')}>{saveButtonLabel(busy, 'Save review')}</button></> : <EmptyState icon={ShieldCheck} title="Good writing deserves a second look" text="Get clear review notes without pretending to verify originality or external facts." />}</section></div>
  </>;
}

function Research({ busy, perform, requestAI, saveRecord }) {
  const [topic, setTopic] = useState('');
  const [result, setResult] = useState(null);
  async function startResearch(event) { event.preventDefault(); await perform(async () => setResult(await requestAI('research', { topic }))); }
  return <>
    <PageHeader eyebrow="START WITH THE REAL STORY" title="Research workspace" description="Find credible sources and a careful summary. Every reference comes from live web search and links back to its source." />
    <section className="research-hero panel"><div className="research-hero-copy"><span className="section-label">EVIDENCE FIRST</span><h2>Research that shows<br />its <span>work.</span></h2><p>Search the web, review source links, and separate useful facts from claims that need another look.</p><div className="research-source-note"><ShieldCheck size={16} /> Sources are retrieved live. No references are invented.</div></div><form className="research-topic-form" onSubmit={startResearch}><label htmlFor="research-topic">What are you researching?</label><textarea id="research-topic" required minLength={3} maxLength={500} rows="3" value={topic} onChange={event => setTopic(event.target.value)} placeholder="e.g. How are small businesses adopting circular packaging?" /><button className="button primary wide" disabled={busy || topic.trim().length < 3}>{busy ? <Loading label="Searching and synthesizing..." /> : <><Search size={16} /> Research this topic</>}</button><span className="api-hint">Requires a server-side web search API key.</span></form></section>
    {result && <div className="research-results"><section className="panel summary-panel"><div className="panel-heading"><div><span className="section-label">RESEARCH SUMMARY</span><h3>{topic}</h3></div><button className="button secondary small-button" onClick={() => perform(() => saveRecord('research_sources', { topic, summary: result.summary, keyFacts: result.keyFacts, cautions: result.cautions, sources: result.sources }), 'Research saved to your workspace.')}>{saveButtonLabel(busy, 'Save research')}</button></div><p className="research-summary">{result.summary}</p><div className="fact-caution-grid"><div><span className="section-label">KEY FACTS</span>{(result.keyFacts || []).map((fact, index) => <div className="fact-row" key={index}><Check size={15} /><p>{fact.claim} <sup>{(fact.sourceNumbers || []).map(number => `[${number}]`).join(' ')}</sup></p></div>)}</div><div><span className="section-label">WORTH A SECOND LOOK</span>{(result.cautions || []).length ? result.cautions.map((item, index) => <div className="caution-row" key={index}><CircleHelp size={15} /><p>{item}</p></div>) : <p className="subtle-copy">No specific cautions noted.</p>}</div></div></section><section className="panel source-panel"><div className="panel-heading"><div><span className="section-label">THE RECEIPTS</span><h3>Sources ({result.sources?.length || 0})</h3></div></div>{(result.sources || []).map((source, index) => <a className="source-row" key={source.url} href={source.url} target="_blank" rel="noreferrer"><span className="source-number">{index + 1}</span><span><b>{source.title}</b><i>{source.url}</i>{source.publishedDate && <small>Published {source.publishedDate}</small>}</span><ArrowRight size={15} /></a>)}</section></div>}
  </>;
}

function Repurpose({ busy, perform, requestAI, saveRecord }) {
  const [content, setContent] = useState('');
  const [format, setFormat] = useState('LinkedIn post');
  const [result, setResult] = useState(null);
  async function create(event) { event.preventDefault(); await perform(async () => setResult(await requestAI('repurpose', { content, format }))); }
  return <>
    <PageHeader eyebrow="ONE IDEA, MORE WAYS TO SHARE" title="Repurpose content" description="Keep the heart of your original idea while giving it a format-native second life." />
    <div className="repurpose-layout"><section className="panel repurpose-form-panel"><div className="panel-heading"><div><span className="section-label">THE SOURCE MATERIAL</span><h3>Start with something good</h3></div></div><form className="stack-form" onSubmit={create}><label>Paste an article, post, or a few key points<textarea required minLength={30} maxLength={12000} rows="12" value={content} onChange={event => setContent(event.target.value)} placeholder="Your original content goes here. We'll preserve the central idea while adapting the format." /></label><div className="character-count">{content.length.toLocaleString()} / 12,000 characters</div><label>Repurpose into<select value={format} onChange={event => setFormat(event.target.value)}>{['LinkedIn post', 'Instagram caption', 'Facebook post', 'YouTube script', 'Short-form video script', 'Short summary'].map(item => <option key={item}>{item}</option>)}</select></label><button className="button primary wide" disabled={busy || content.trim().length < 30}>{busy ? <Loading label="Adapting your content..." /> : <><Sparkles size={17} /> Create a new format</>}</button></form></section>
    <section className={`panel repurpose-result ${result ? 'has-result' : ''}`}>{result ? <><div className="result-toolbar"><div><span className="section-label">THE NEW CUT</span><span className="result-meta">{format}</span></div><CopyButton value={`${result.title}\n\n${result.content}`} /></div><input className="result-title-input" aria-label="Repurposed title" value={result.title || ''} onChange={event => setResult({ ...result, title: event.target.value })} /><textarea className="result-editor" aria-label="Edit repurposed content" rows="16" value={result.content || ''} onChange={event => setResult({ ...result, content: event.target.value })} /><p className="subtle-copy">{result.notes}</p><div className="result-footer"><span>{(result.content || '').trim().split(/\s+/).filter(Boolean).length} words</span><SaveContentButton content={result.content || ''} title={result.title} format={format} saveRecord={saveRecord} busy={busy} /></div></> : <EmptyState icon={ArrowRight} title="Give your big idea another life" text="Choose a destination and we’ll help reshape your content without losing the point." />}</section></div>
  </>;
}

function Calendar({ data, busy, perform, saveRecord, removeRecord }) {
  const [form, setForm] = useState({ title: '', date: '', platform: 'Blog', status: 'Scheduled', notes: '' });
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('All');
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const entries = useMemo(() => [...data.content_calendar].filter(item => filter === 'All' || item.status === filter).sort((a, b) => (a.date || '').localeCompare(b.date || '')), [data.content_calendar, filter]);
  const calendarCells = getCalendarCells(month);
  const monthLabel = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  async function submit(event) { event.preventDefault(); const saved = await perform(() => saveRecord('content_calendar', form, editing), editing ? 'Calendar item updated.' : 'Content added to your calendar.'); if (saved) { setForm({ title: '', date: '', platform: 'Blog', status: 'Scheduled', notes: '' }); setEditing(null); } }
  function beginEdit(item) { setEditing(item.id); setForm({ title: item.title || '', date: item.date || '', platform: item.platform || 'Blog', status: item.status || 'Scheduled', notes: item.notes || '' }); }
  return <>
    <PageHeader eyebrow="PLAN THE NEXT CHAPTER" title="Content calendar" description="A calm place to organize what’s in draft, on the schedule, and already done." />
    <div className="calendar-layout"><section className="panel calendar-editor"><div className="panel-heading"><div><span className="section-label">{editing ? 'MAKE A CHANGE' : 'ADD TO YOUR PLAN'}</span><h3>{editing ? 'Edit calendar item' : 'Plan a piece of content'}</h3></div>{editing && <button className="icon-button" aria-label="Cancel edit" onClick={() => { setEditing(null); setForm({ title: '', date: '', platform: 'Blog', status: 'Scheduled', notes: '' }); }}><X size={17} /></button>}</div><form className="stack-form" onSubmit={submit}><label>Working title<input required maxLength={180} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} placeholder="A short, clear working title" /></label><div className="field-row"><label>Publish date<input type="date" required value={form.date} onChange={event => setForm({ ...form, date: event.target.value })} /></label><label>Platform<select value={form.platform} onChange={event => setForm({ ...form, platform: event.target.value })}>{['Blog', 'LinkedIn', 'Instagram', 'Facebook', 'YouTube', 'Newsletter', 'Other'].map(item => <option key={item}>{item}</option>)}</select></label></div><label>Status<select value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}>{['Draft', 'Scheduled', 'Completed'].map(item => <option key={item}>{item}</option>)}</select></label><label>Notes <span className="optional">Optional</span><textarea rows="3" maxLength={1000} value={form.notes} onChange={event => setForm({ ...form, notes: event.target.value })} placeholder="Campaign, link, or reminder..." /></label><button className="button primary wide" disabled={busy}>{busy ? <Loading label="Saving..." /> : <>{editing ? <Check size={16} /> : <Plus size={16} />}{editing ? 'Update calendar item' : 'Add to calendar'}</>}</button></form></section>
      <section className="panel calendar-list-panel"><div className="panel-heading"><div><span className="section-label">YOUR PUBLISHING PLAN</span><h3>{entries.length} {entries.length === 1 ? 'piece' : 'pieces'} of content</h3></div><select className="filter-select" aria-label="Filter by status" value={filter} onChange={event => setFilter(event.target.value)}>{['All', 'Draft', 'Scheduled', 'Completed'].map(item => <option key={item}>{item}</option>)}</select></div>
        <div className="calendar-month-heading"><b>{monthLabel}</b><div><button className="icon-button" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={17} /></button><button className="icon-button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={17} /></button></div></div>
        <div className="month-grid"><div className="weekday-row">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <span key={day}>{day}</span>)}</div><div className="month-days">{calendarCells.map((date, index) => { const key = date ? localDateKey(date) : `blank-${index}`; const dayEntries = date ? entries.filter(entry => entry.date === key) : []; return <div key={key} className={`month-cell ${date?.getMonth() !== month.getMonth() ? 'outside-month' : ''}`}><span className="month-day-number">{date?.getDate()}</span>{dayEntries.slice(0, 2).map(entry => <button key={entry.id} className={`month-event event-${(entry.status || 'draft').toLowerCase()}`} title={`${entry.title} — ${entry.platform}`} onClick={() => beginEdit(entry)}>{entry.title}</button>)}{dayEntries.length > 2 && <span className="more-events">+{dayEntries.length - 2} more</span>}</div>; })}</div></div>
        <div className="calendar-list-title"><span className="section-label">CONTENT DETAILS</span></div>
        {entries.length ? <div className="calendar-list">{entries.map(item => <article className="calendar-entry" key={item.id}><div className="calendar-date"><b>{calendarDay(item.date)}</b><span>{calendarMonth(item.date)}</span></div><div className="calendar-entry-content"><div className="calendar-entry-head"><b>{item.title}</b><span className={`status-pill status-${(item.status || 'draft').toLowerCase()}`}>{item.status}</span></div><span className="calendar-entry-meta">{item.platform} <i>·</i> {item.date || 'No date'}</span>{item.notes && <p>{item.notes}</p>}<div className="entry-actions"><button onClick={() => beginEdit(item)}>Edit</button><button className="delete-action" onClick={() => window.confirm(`Delete "${item.title}" from your calendar?`) && perform(() => removeRecord('content_calendar', item.id))}><Trash2 size={13} /> Delete</button></div></div></article>)}</div> : <EmptyState icon={CalendarDays} title="Your plan, at your pace" text={filter === 'All' ? 'Add your first piece of content to start planning.' : `No ${filter.toLowerCase()} items yet.`} />}</section>
    </div>
  </>;
}
function localDateKey(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
function getCalendarCells(month) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const offset = new Date(year, monthIndex, 1).getDay();
  const cellCount = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({ length: cellCount }, (_, index) => new Date(year, monthIndex, index - offset + 1));
}
function calendarDay(date) { if (!date) return '—'; const parsed = new Date(`${date}T12:00:00`); return Number.isNaN(parsed.getTime()) ? '—' : String(parsed.getDate()).padStart(2, '0'); }
function calendarMonth(date) { if (!date) return 'DATE'; const parsed = new Date(`${date}T12:00:00`); return Number.isNaN(parsed.getTime()) ? 'DATE' : parsed.toLocaleDateString(undefined, { month: 'short' }).toUpperCase(); }

function SavedArticles({ data, queryText, setQueryText, removeRecord, busy, perform, saveRecord }) {
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState(null);
  const filtered = data.generated_content.filter(item => `${item.title || ''} ${item.content || ''} ${item.format || ''}`.toLowerCase().includes(queryText.toLowerCase()));
  return <>
    <PageHeader eyebrow="YOUR IDEAS, KEPT CLOSE" title="Saved articles" description="Your writing stays yours. Revisit, edit, copy, or remove any draft in your workspace." />
    <section className="panel saved-list-panel"><div className="saved-toolbar"><div className="input-with-icon saved-search"><Search size={16} /><input aria-label="Search saved articles" value={queryText} onChange={event => setQueryText(event.target.value)} placeholder="Search your content..." /></div><span>{filtered.length} {filtered.length === 1 ? 'article' : 'articles'}</span></div>
      {filtered.length ? <div className="saved-article-list">{filtered.map(item => <article className="saved-article" key={item.id}><div className="saved-article-top"><span className="saved-article-icon"><FileText size={18} /></span><div className="saved-article-info"><div className="saved-article-title"><h3>{item.title || 'Untitled draft'}</h3><span className="status-pill status-draft">Draft</span></div><span>{item.format || 'Article'} <i>·</i> {friendlyDate(item.createdAt)} <i>·</i> {(item.content || '').trim().split(/\s+/).filter(Boolean).length} words</span></div><div className="saved-actions"><button className="icon-button" aria-label="Copy article" title="Copy article" onClick={() => navigator.clipboard.writeText(item.content || '')}><ArrowDownToLine size={16} /></button><button className="icon-button" aria-label="Edit article" title="Edit article" onClick={() => { setEditing(item.id); setDraft({ title: item.title || '', content: item.content || '', format: item.format || 'Article' }); }}><Settings size={16} /></button><button className="icon-button danger-hover" aria-label="Delete article" title="Delete article" onClick={() => window.confirm(`Delete "${item.title}"? This cannot be undone.`) && perform(() => removeRecord('generated_content', item.id))}><Trash2 size={16} /></button></div></div>{editing === item.id ? <div className="saved-edit"><input className="result-title-input" aria-label="Edit title" value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} /><textarea className="result-editor" aria-label="Edit article content" rows="12" value={draft.content} onChange={event => setDraft({ ...draft, content: event.target.value })} /><div className="entry-actions"><button onClick={() => { setEditing(null); setDraft(null); }}>Cancel</button><button className="button primary small-button" disabled={busy} onClick={async () => { const saved = await perform(() => saveRecord('generated_content', draft, item.id), 'Article updated.'); if (saved) { setEditing(null); setDraft(null); } }}>{busy ? <Loading label="Saving..." /> : <><Check size={14} /> Save changes</>}</button></div></div> : <p className="saved-excerpt">{(item.content || '').slice(0, 260)}{item.content?.length > 260 ? '…' : ''}</p>}</article>)}</div> : <EmptyState icon={queryText ? Search : BookOpen} title={queryText ? 'No matching articles' : 'A space for your best ideas'} text={queryText ? 'Try another search phrase.' : 'Create a draft and save it here to keep building on it.'} />}</section>
  </>;
}

function SettingsPage({ user, profile, setProfile, perform, busy }) {
  const [draft, setDraft] = useState({ displayName: profile.displayName || user.displayName || '', workspaceName: profile.workspaceName || 'My workspace' });
  useEffect(() => setDraft({ displayName: profile.displayName || user.displayName || '', workspaceName: profile.workspaceName || 'My workspace' }), [profile, user]);
  async function save(event) { event.preventDefault(); await perform(async () => { const clean = { displayName: draft.displayName.trim(), workspaceName: draft.workspaceName.trim(), ownerUid: user.uid, updatedAt: serverTimestamp() }; await setDoc(doc(db, 'user_profiles', user.uid), clean, { merge: true }); if (draft.displayName.trim() !== user.displayName) await updateProfile(user, { displayName: draft.displayName.trim() }); setProfile(clean); }, 'Profile settings updated.'); }
  return <>
    <PageHeader eyebrow="YOUR SPACE, YOUR WAY" title="Settings & profile" description="Manage your workspace identity and understand how your information is handled." />
    <div className="settings-layout"><section className="panel settings-card"><div className="panel-heading"><div><span className="section-label">PROFILE</span><h3>Your workspace identity</h3></div><span className="settings-avatar">{(draft.displayName || 'C').slice(0, 1).toUpperCase()}</span></div><form className="stack-form" onSubmit={save}><label>Display name<input required maxLength={80} value={draft.displayName} onChange={event => setDraft({ ...draft, displayName: event.target.value })} /></label><label>Workspace name<input required maxLength={80} value={draft.workspaceName} onChange={event => setDraft({ ...draft, workspaceName: event.target.value })} /></label><label>Email address<input value={user.email || ''} readOnly /></label><button className="button primary" disabled={busy}>{busy ? <Loading label="Saving..." /> : <><Check size={16} /> Save profile</>}</button></form></section>
      <div className="settings-side"><section className="panel privacy-card"><span className="privacy-icon"><ShieldCheck size={20} /></span><span className="section-label">YOUR DATA, YOURS</span><h3>Private by design</h3><p>Your workspace records are associated with your authenticated account. Firestore security rules restrict access by user ID.</p><div className="privacy-list"><span><Check size={14} /> Content stays in your Firebase project</span><span><Check size={14} /> AI keys remain on the server</span><span><Check size={14} /> Nothing is published without approval</span></div></section>
      <section className="panel integration-card"><span className="section-label">INTEGRATIONS</span><h3>Connect your tools</h3><p>Performance reporting stays empty until a real analytics integration is configured.</p><div className="integration-row"><span className="integration-logo search-console">G</span><div><b>Google Search Console</b><span>Search performance data</span></div><span className="coming-soon">Not connected</span></div><div className="integration-row"><span className="integration-logo analytics">A</span><div><b>Google Analytics</b><span>Traffic and engagement</span></div><span className="coming-soon">Not connected</span></div><div className="integration-row"><span className="integration-logo web-search"><Search size={15} /></span><div><b>Web research</b><span>Live sources via Tavily</span></div><span className="coming-soon">Server setup</span></div></section></div></div>
    <div className="settings-signout"><div><b>Ready to wrap up?</b><span>Sign out of your ContentCraft workspace on this device.</span></div><button className="button secondary" onClick={() => signOut(auth)}><LogOut size={16} /> Sign out</button></div>
  </>;
}

export default App;
