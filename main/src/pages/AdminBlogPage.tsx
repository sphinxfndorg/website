import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Heading2,
  Lock,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  useFirebaseAuth,
} from '../context/FirebaseAuthContext';
import {
  addDelegatedAdmin,
  AdminUserRecord,
  BLOG_CATEGORIES,
  BLOG_SCHEMA_LIMITS,
  deleteBlogPost,
  estimateReadingTime,
  fetchAllAdminPosts,
  fetchDelegatedAdmins,
  D1BlogPost,
  PostStatus,
  removeDelegatedAdmin,
  saveBlogPost,
  seedBaselineBriefings,
  slugifyTitle,
} from '../services/blogService';
import { BlogCategory } from '../data/blog';
import { PageMeta } from '../components/PageMeta';
import { ArticleMarkdownRenderer } from '../components/ArticleMarkdownRenderer';

type WorkspaceTab = 'articles' | 'admins';
type EditorViewMode = 'write' | 'preview';

const EMPTY_FORM = {
  slug: '',
  title: '',
  category: 'Engineering' as BlogCategory,
  publishedLabel: 'Technical Briefing',
  readingTime: '4 min read',
  author: 'Sphinx Protocol Engineering',
  summary: '',
  content: '',
  status: 'draft' as PostStatus,
};

export function AdminBlogPage() {
  const {
    authReady,
    user,
    isAdmin,
    isBootstrappedAdmin,
    adminChecking,
    authError,
    signInWithGoogle,
    signOutUser,
    completeTotp,
    bootstrapPrimaryBlogAdmin,
    refreshAdminAccess,
    beginTotpEnrollment,
    activateTotpEnrollment,
  } = useFirebaseAuth();

  const [tab, setTab] = useState<WorkspaceTab>('articles');
  const [posts, setPosts] = useState<D1BlogPost[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | PostStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editorMode, setEditorMode] = useState<EditorViewMode>('write');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Delegated Admins state (super-admin only)
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [adminsLoading, setAdminsLoading] = useState(false);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [setupTokenInput, setSetupTokenInput] = useState('');
  const [setupInfo, setSetupInfo] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [mfaFeedback, setMfaFeedback] = useState('');

  const loadPosts = useCallback(async () => {
    setPostsLoading(true);
    try {
      const list = await fetchAllAdminPosts();
      setPosts(list);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load articles.',
      });
    } finally {
      setPostsLoading(false);
    }
  }, []);

  const loadAdmins = useCallback(async () => {
    if (!isBootstrappedAdmin) return;
    setAdminsLoading(true);
    try {
      const list = await fetchDelegatedAdmins();
      setAdmins(list);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load administrators.',
      });
    } finally {
      setAdminsLoading(false);
    }
  }, [isBootstrappedAdmin]);

  useEffect(() => {
    if (authReady && user && isAdmin) {
      void loadPosts();
      if (isBootstrappedAdmin) {
        void loadAdmins();
      }
    }
  }, [authReady, user, isAdmin, isBootstrappedAdmin, loadPosts, loadAdmins]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      const matchesStatus = statusFilter === 'all' || post.status === statusFilter;
      const matchesQuery =
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.slug.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [posts, statusFilter, searchQuery]);

  const startNewArticle = () => {
    setEditingSlug(null);
    setSlugTouched(false);
    setForm(EMPTY_FORM);
    setEditorMode('write');
    setConfirmDeleteSlug(null);
    setFeedback(null);
  };

  const selectArticleForEdit = (post: D1BlogPost) => {
    setEditingSlug(post.slug);
    setSlugTouched(true);
    setForm({
      slug: post.slug,
      title: post.title,
      category: post.category,
      publishedLabel: post.publishedLabel,
      readingTime: post.readingTime,
      author: post.author,
      summary: post.summary,
      content: post.content,
      status: post.status,
    });
    setEditorMode('write');
    setConfirmDeleteSlug(null);
    setFeedback(null);
  };

  const handleTitleChange = (title: string) => {
    setForm((prev) => ({
      ...prev,
      title,
      slug: !editingSlug && !slugTouched ? slugifyTitle(title) : prev.slug,
    }));
  };

  const handleSave = async (targetStatus: PostStatus) => {
    if (!user) return;
    setFeedback(null);
    setSaving(true);
    try {
      const payload = { ...form, status: targetStatus };
      await saveBlogPost(payload, editingSlug ? 'update' : 'create', user.uid);
      setForm(payload);
      if (!editingSlug) {
        setEditingSlug(payload.slug.trim());
        setSlugTouched(true);
      }
      await loadPosts();
      setFeedback({
        type: 'success',
        text:
          targetStatus === 'published'
            ? 'Article published to the live Sphinx blog.'
            : 'Draft saved securely in D1.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save article.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (slug: string) => {
    setFeedback(null);
    setSaving(true);
    try {
      await deleteBlogPost(slug);
      setConfirmDeleteSlug(null);
      if (editingSlug === slug) {
        startNewArticle();
      }
      await loadPosts();
      setFeedback({ type: 'success', text: `Deleted "${slug}".` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete article.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSeedBaseline = async () => {
    if (!user) return;
    setSeeding(true);
    setFeedback(null);
    try {
      const added = await seedBaselineBriefings(user.uid);
      await loadPosts();
      setFeedback({
        type: 'success',
        text:
          added > 0
            ? `Imported ${added} baseline Sphinx technical briefing(s) into D1.`
            : 'All baseline technical briefings are already present in D1.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to import baseline briefings.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setAddingAdmin(true);
    setFeedback(null);
    try {
      await addDelegatedAdmin({
        uid: newAdminUid,
        label: newAdminLabel,
        email: newAdminEmail,
        addedByUid: user.uid,
      });
      setNewAdminUid('');
      setNewAdminLabel('');
      setNewAdminEmail('');
      await loadAdmins();
      setFeedback({ type: 'success', text: 'Administrator access granted.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to add administrator.',
      });
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (uid: string) => {
    setFeedback(null);
    try {
      await removeDelegatedAdmin(uid);
      await loadAdmins();
      setFeedback({ type: 'success', text: 'Administrator access revoked.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to revoke administrator.',
      });
    }
  };

  const copyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const insertSnippet = (snippet: string) => {
    setForm((prev) => ({
      ...prev,
      content: prev.content ? `${prev.content.trimEnd()}\n\n${snippet}` : snippet,
    }));
  };

  // Loading state
  if (!authReady || adminChecking) {
    return (
      <>
        <PageMeta
          title="Admin Blog Studio | Sphinx Foundation"
          description="Protected editorial workspace for Sphinx Foundation administrators."
        />
        <section className="py-24">
          <div className="max-w-md mx-auto px-4 text-center space-y-3">
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
              Verifying Session
            </p>
            <p className="text-sm text-[var(--text-secondary)]">
              Checking Firebase Authentication and administrator permissions...
            </p>
          </div>
        </section>
      </>
    );
  }

  // Unauthenticated gate
  if (!user) {
    return (
      <>
        <PageMeta
          title="Admin Sign In | Sphinx Foundation"
          description="Sign in with an authorized Sphinx Foundation Google account to write, edit, and publish blog articles."
        />
        <section className="py-20 lg:py-28 bg-protocol-grid">
          <div className="max-w-lg mx-auto px-4 sm:px-6">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--accent-cyan)]">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">
                    Protected CMS
                  </p>
                  <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
                    Admin Blog Studio
                  </h1>
                </div>
              </div>

              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                Sign in with an authorized Sphinx Foundation Google account to create drafts,
                edit technical briefings, and publish articles directly to the Sphinx Blog.
              </p>

              {authError && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={signInWithGoogle}
                className="w-full py-3 px-5 rounded-md bg-[var(--accent-cyan)] text-slate-950 font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer"
              >
                Sign in with Google
              </button>

              <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
                <Link to="/blog" className="hover:text-[var(--accent-cyan)]">
                  Return to Public Blog
                </Link>
                <span>Protected by Google sign-in, recent authentication, and a D1 admin allowlist</span>
              </div>
            </div>
          </div>
        </section>
      </>
    );
  }

  // Signed in, but not an administrator
  if (!isAdmin) {
    const isPrimaryBootstrapCandidate = user?.email?.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
    const canBootstrapPrimary = isPrimaryBootstrapCandidate && authError?.includes('Blog administrator allowlist entry required.');
    return (
      <>
        <PageMeta
          title="Access Restricted | Sphinx Foundation"
          description="Administrator access is required to edit or publish Sphinx blog articles."
        />
        <section className="py-20 lg:py-28 bg-protocol-grid">
          <div className="max-w-xl mx-auto px-4 sm:px-6">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 space-y-6">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-gold)] mb-2">
                  Authorization Required
                </p>
                <h1 className="text-2xl font-semibold text-[var(--text-primary)] mb-2">
                  Administrator Access Restricted
                </h1>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {canBootstrapPrimary
                    ? <>This is the configured primary blog administrator account. An operator must issue a one-time setup token bound to your Firebase UID before you can enroll Google Authenticator.</>
                    : authError || <>Your signed-in account ({user.email}) is not registered as a Sphinx Blog editor. Ask the primary administrator ({BOOTSTRAPPED_ADMIN_EMAIL}) to add your Firebase UID, or switch accounts.</>}
                </p>
              </div>

              {(authError?.includes('Complete administrator TOTP verification') || canBootstrapPrimary) && (
                <div className="space-y-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                  {!canBootstrapPrimary && <form onSubmit={async (event) => { event.preventDefault(); setMfaFeedback(''); try { await completeTotp(totpCode.trim()); } catch (error) { setMfaFeedback(error instanceof Error ? error.message : 'TOTP verification failed.'); } }} className="space-y-3">
                    <label className="block text-sm text-[var(--text-secondary)]">Google Authenticator code or unused recovery code<input required value={totpCode} onChange={(event) => setTotpCode(event.target.value)} autoComplete="one-time-code" inputMode="numeric" className="mt-2 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 font-mono tracking-widest text-[var(--text-primary)]" /></label>
                    <button className="rounded bg-[var(--accent-cyan)] px-4 py-2 font-semibold text-slate-950">Verify TOTP</button>
                  </form>}
                  {!setupInfo ? <form onSubmit={async (event) => { event.preventDefault(); setMfaFeedback(''); try { setSetupInfo(canBootstrapPrimary ? await bootstrapPrimaryBlogAdmin(setupTokenInput.trim()) : await beginTotpEnrollment(setupTokenInput.trim())); } catch (error) { setMfaFeedback(error instanceof Error ? error.message : 'Unable to start TOTP enrollment.'); } }} className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                    <label className="block text-sm text-[var(--text-secondary)]">{canBootstrapPrimary ? 'Primary administrator bootstrap token' : 'First-time enrollment setup token'}<input required value={setupTokenInput} onChange={(event) => setSetupTokenInput(event.target.value)} autoComplete="off" className="mt-2 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 font-mono text-[var(--text-primary)]" /></label>
                    <button className="rounded border border-[var(--border-strong)] px-4 py-2 text-[var(--text-primary)]">{canBootstrapPrimary ? 'Provision primary editor and begin setup' : 'Begin authenticator setup'}</button>
                  </form> : <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                    <p className="text-sm text-[var(--text-secondary)]">Add this key to Google Authenticator, then enter the first code to activate it. The key is shown only during this setup.</p>
                    <code className="block break-all rounded bg-black/30 p-3 font-mono text-sm text-[var(--accent-cyan)]">{setupInfo.secret}</code>
                    <a href={setupInfo.otpauthUrl} className="break-all text-xs underline">Authenticator setup URI</a>
                    <form onSubmit={async (event) => { event.preventDefault(); setMfaFeedback(''); try { setRecoveryCodes(await activateTotpEnrollment(totpCode.trim())); setSetupInfo(null); setMfaFeedback('Authenticator activated. Save each recovery code now; they are shown once.'); } catch (error) { setMfaFeedback(error instanceof Error ? error.message : 'Unable to activate the authenticator.'); } }} className="space-y-3">
                      <label className="block text-sm text-[var(--text-secondary)]">First authenticator code<input required value={totpCode} onChange={(event) => setTotpCode(event.target.value)} autoComplete="one-time-code" inputMode="numeric" className="mt-2 w-full rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 font-mono tracking-widest text-[var(--text-primary)]" /></label>
                      <button className="rounded bg-[var(--accent-cyan)] px-4 py-2 font-semibold text-slate-950">Activate authenticator</button>
                    </form>
                  </div>}
                  {mfaFeedback && <p role="status" className="text-sm text-[var(--accent-cyan)]">{mfaFeedback}</p>}
                  {recoveryCodes.length > 0 && <div className="rounded border border-amber-500/30 bg-amber-500/5 p-3 space-y-3"><p className="mb-2 text-sm font-semibold text-amber-300">Save these one-time recovery codes now.</p><code className="block break-all font-mono text-xs text-[var(--text-primary)]">{recoveryCodes.join(' · ')}</code><button type="button" onClick={async () => { try { await refreshAdminAccess(); setRecoveryCodes([]); } catch (error) { setMfaFeedback(error instanceof Error ? error.message : 'Unable to open the editor workspace.'); } }} className="rounded bg-[var(--accent-cyan)] px-4 py-2 text-sm font-semibold text-slate-950">I saved them — continue to the Blog Studio</button></div>}
                </div>
              )}

              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-2">
                <p className="font-mono text-xs text-[var(--text-muted)]">Your Firebase UID</p>
                <div className="flex items-center justify-between gap-2">
                  <code className="font-mono text-xs text-[var(--accent-cyan)] break-all">
                    {user.uid}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyUid(user.uid)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] cursor-pointer shrink-0"
                  >
                    {copiedUid ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={signOutUser}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out / Switch Account</span>
                </button>
                <Link
                  to="/blog"
                  className="inline-flex items-center px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)]"
                >
                  View Public Blog
                </Link>
              </div>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageMeta
        title="Admin Blog Studio | Sphinx Foundation"
        description="Write, preview, and publish Sphinx Foundation technical briefings."
      />

      {/* Top Studio Header */}
      <section className="py-10 border-b border-[var(--border-subtle)] bg-protocol-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)] mb-2">
              {isBootstrappedAdmin ? 'Super Admin' : 'Verified Editor'} · {user.email}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
              Sphinx Admin Blog Studio
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isBootstrappedAdmin && (
              <div className="flex items-center p-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <button
                  type="button"
                  onClick={() => setTab('articles')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                    tab === 'articles'
                      ? 'bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Articles</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('admins')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                    tab === 'admins'
                      ? 'bg-[var(--accent-cyan)] text-slate-950 font-semibold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Administrators</span>
                </button>
              </div>
            )}

            <Link
              to="/blog"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)]"
            >
              <span>Public Blog</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            <button
              type="button"
              onClick={signOutUser}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </section>

      <section className="py-10 lg:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          {feedback && (
            <div
              className={`rounded-lg border px-4 py-3 text-sm flex items-center justify-between gap-4 ${
                feedback.type === 'success'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-red-500/40 bg-red-500/10 text-red-300'
              }`}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="font-mono text-xs underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {tab === 'articles' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Sidebar: Posts List */}
              <aside className="lg:col-span-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">
                    Articles ({posts.length})
                  </h2>
                  <button
                    type="button"
                    onClick={startNewArticle}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Post</span>
                  </button>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs">
                  {(['all', 'published', 'draft'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setStatusFilter(status)}
                      className={`flex-1 py-1.5 rounded capitalize cursor-pointer ${
                        statusFilter === status
                          ? 'bg-[var(--bg-surface)] text-[var(--accent-cyan)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by title or slug..."
                  aria-label="Filter articles"
                  className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--text-primary)]"
                />

                {postsLoading ? (
                  <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                    Loading D1 articles...
                  </p>
                ) : filteredPosts.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[var(--border-strong)] p-5 text-center space-y-3">
                    <p className="text-xs text-[var(--text-secondary)]">
                      {posts.length === 0
                        ? 'No articles are stored in D1 yet. Write a new post or import the baseline technical briefings to edit them.'
                        : 'No articles match the current filter.'}
                    </p>
                    {posts.length === 0 && (
                      <button
                        type="button"
                        disabled={seeding}
                        onClick={handleSeedBaseline}
                        className="px-3.5 py-2 text-xs font-medium rounded-md border border-[var(--border-strong)] text-[var(--accent-cyan)] hover:border-[var(--accent-cyan)] cursor-pointer disabled:opacity-50"
                      >
                        {seeding ? 'Importing...' : 'Import 4 Baseline Briefings'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                    {filteredPosts.map((post) => {
                      const isSelected = editingSlug === post.slug;
                      return (
                        <button
                          key={post.slug}
                          type="button"
                          onClick={() => selectArticleForEdit(post)}
                          className={`w-full text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[var(--accent-cyan)] bg-[var(--bg-elevated)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1 text-[11px] font-mono">
                            <span
                              className={
                                post.status === 'published'
                                  ? 'text-emerald-400'
                                  : 'text-[var(--accent-gold)]'
                              }
                            >
                              {post.status === 'published' ? 'Published' : 'Draft'}
                            </span>
                            <span className="text-[var(--text-muted)]">{post.category}</span>
                          </div>
                          <p className="text-sm font-medium text-[var(--text-primary)] line-clamp-2">
                            {post.title}
                          </p>
                          <p className="font-mono text-[11px] text-[var(--text-muted)] truncate mt-1">
                            /blog/{post.slug}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </aside>

              {/* Right Main Editor */}
              <div className="lg:col-span-8 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
                  <div>
                    <p className="font-mono text-xs text-[var(--accent-cyan)]">
                      {editingSlug ? `Editing /blog/${editingSlug}` : 'New Technical Briefing'}
                    </p>
                    <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                      {editingSlug ? form.title || editingSlug : 'Compose Article'}
                    </h2>
                  </div>

                  <div className="flex items-center gap-1 p-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs">
                    <button
                      type="button"
                      onClick={() => setEditorMode('write')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded cursor-pointer ${
                        editorMode === 'write'
                          ? 'bg-[var(--bg-surface)] text-[var(--accent-cyan)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Write</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorMode('preview')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded cursor-pointer ${
                        editorMode === 'preview'
                          ? 'bg-[var(--bg-surface)] text-[var(--accent-cyan)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                  </div>
                </div>

                {editorMode === 'preview' ? (
                  <div className="space-y-6 py-2">
                    <div className="space-y-3 border-b border-[var(--border-subtle)] pb-6">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span>{form.category}</span>
                        <span>·</span>
                        <span>{form.publishedLabel || 'Technical Briefing'}</span>
                        <span>·</span>
                        <span>{form.readingTime || '4 min read'}</span>
                        <span>·</span>
                        <span>{form.author || 'Sphinx Foundation'}</span>
                      </div>
                      <h3 className="text-3xl font-bold text-[var(--text-primary)]">
                        {form.title || 'Untitled Briefing'}
                      </h3>
                      <p className="text-base text-[var(--text-secondary)] leading-relaxed">
                        {form.summary || 'Article summary preview...'}
                      </p>
                    </div>
                    <ArticleMarkdownRenderer content={form.content} />
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="md:col-span-2">
                        <label
                          htmlFor="blog-title"
                          className="block font-mono text-xs text-[var(--text-muted)] mb-1.5"
                        >
                          Article Title ({form.title.length}/{BLOG_SCHEMA_LIMITS.titleMax})
                        </label>
                        <input
                          id="blog-title"
                          type="text"
                          value={form.title}
                          maxLength={BLOG_SCHEMA_LIMITS.titleMax}
                          onChange={(e) => handleTitleChange(e.target.value)}
                          placeholder="e.g. Post-Quantum Wallet Key Rotation in Sphinx v1"
                          className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="blog-slug"
                          className="block font-mono text-xs text-[var(--text-muted)] mb-1.5"
                        >
                          URL Slug {editingSlug ? '(locked)' : '(lowercase & hyphens)'}
                        </label>
                        <input
                          id="blog-slug"
                          type="text"
                          value={form.slug}
                          disabled={Boolean(editingSlug)}
                          maxLength={BLOG_SCHEMA_LIMITS.slugMax}
                          onChange={(e) => {
                            setSlugTouched(true);
                            setForm((prev) => ({
                              ...prev,
                              slug: e.target.value.toLowerCase(),
                            }));
                          }}
                          placeholder="post-quantum-wallet-key-rotation"
                          className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 font-mono text-xs text-[var(--text-primary)] disabled:opacity-60"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="blog-category"
                          className="block font-mono text-xs text-[var(--text-muted)] mb-1.5"
                        >
                          Category
                        </label>
                        <select
                          id="blog-category"
                          value={form.category}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              category: e.target.value as BlogCategory,
                            }))
                          }
                          className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                        >
                          {BLOG_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="blog-label"
                          className="block font-mono text-xs text-[var(--text-muted)] mb-1.5"
                        >
                          Classification Label
                        </label>
                        <input
                          id="blog-label"
                          type="text"
                          value={form.publishedLabel}
                          maxLength={BLOG_SCHEMA_LIMITS.publishedLabelMax}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, publishedLabel: e.target.value }))
                          }
                          placeholder="Technical Briefing"
                          className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="blog-author"
                          className="block font-mono text-xs text-[var(--text-muted)] mb-1.5"
                        >
                          Author Attribution
                        </label>
                        <input
                          id="blog-author"
                          type="text"
                          value={form.author}
                          maxLength={BLOG_SCHEMA_LIMITS.authorMax}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, author: e.target.value }))
                          }
                          placeholder="Sphinx Foundation"
                          className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <div className="flex items-center justify-between mb-1.5">
                          <label
                            htmlFor="blog-reading-time"
                            className="font-mono text-xs text-[var(--text-muted)]"
                          >
                            Reading Time
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                readingTime: estimateReadingTime(prev.content),
                              }))
                            }
                            className="font-mono text-[11px] text-[var(--accent-cyan)] hover:underline cursor-pointer"
                          >
                            Auto-estimate from body
                          </button>
                        </div>
                        <input
                          id="blog-reading-time"
                          type="text"
                          value={form.readingTime}
                          maxLength={BLOG_SCHEMA_LIMITS.readingTimeMax}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, readingTime: e.target.value }))
                          }
                          placeholder="5 min read"
                          className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label
                          htmlFor="blog-summary"
                          className="block font-mono text-xs text-[var(--text-muted)] mb-1.5"
                        >
                          Summary Abstract ({form.summary.length}/{BLOG_SCHEMA_LIMITS.summaryMax})
                        </label>
                        <textarea
                          id="blog-summary"
                          rows={2}
                          value={form.summary}
                          maxLength={BLOG_SCHEMA_LIMITS.summaryMax}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, summary: e.target.value }))
                          }
                          placeholder="Concise summary displayed on blog cards and metadata..."
                          className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]"
                        />
                      </div>

                      <div className="md:col-span-2 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor="blog-content"
                            className="font-mono text-xs text-[var(--text-muted)]"
                          >
                            Article Body — Supports ## Headings &amp; ``` Code Blocks (
                            {form.content.length}/{BLOG_SCHEMA_LIMITS.contentMax})
                          </label>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => insertSnippet('## Section Heading\n\nParagraph text...')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-cyan)] cursor-pointer"
                            >
                              <Heading2 className="w-3 h-3" />
                              <span>Heading</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => insertSnippet('```\n// Protocol snippet\n```')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-mono rounded border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-cyan)] cursor-pointer"
                            >
                              <Code2 className="w-3 h-3" />
                              <span>Code Block</span>
                            </button>
                          </div>
                        </div>
                        <textarea
                          id="blog-content"
                          rows={14}
                          value={form.content}
                          maxLength={BLOG_SCHEMA_LIMITS.contentMax}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, content: e.target.value }))
                          }
                          placeholder={`## Overview\n\nWrite your technical briefing here...\n\n## Specification Details\n\nAdd cryptographic formulas or code snippets below.`}
                          className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-3 font-mono text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Action Bar */}
                <div className="pt-5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSave('published')}
                      className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 cursor-pointer disabled:opacity-50"
                    >
                      {saving
                        ? 'Saving...'
                        : editingSlug && form.status === 'published'
                          ? 'Update Published'
                          : 'Publish Article'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSave('draft')}
                      className="px-4 py-2.5 text-sm font-medium rounded-md border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--accent-cyan)] cursor-pointer disabled:opacity-50"
                    >
                      {editingSlug && form.status === 'published'
                        ? 'Revert to Draft'
                        : 'Save Draft'}
                    </button>
                  </div>

                  {editingSlug && (
                    <div className="flex items-center gap-2">
                      {confirmDeleteSlug === editingSlug ? (
                        <>
                          <span className="text-xs text-red-400">Confirm permanent delete?</span>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDelete(editingSlug)}
                            className="px-3 py-1.5 text-xs font-semibold rounded bg-red-600 text-white hover:bg-red-500 cursor-pointer"
                          >
                            Yes, Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSlug(null)}
                            className="px-3 py-1.5 text-xs rounded border border-[var(--border-strong)] text-[var(--text-secondary)] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSlug(editingSlug)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-red-500/40 text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* Delegated Administrators Management (Super Admin Only) */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <form
                onSubmit={handleAddAdmin}
                className="lg:col-span-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[var(--accent-cyan)]" />
                  <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                    Grant Editor Access
                  </h2>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  Add another team member’s verified Google Firebase UID so they can create,
                  edit, and publish articles on the Sphinx Blog.
                </p>

                <div>
                  <label
                    htmlFor="admin-uid"
                    className="block font-mono text-xs text-[var(--text-muted)] mb-1"
                  >
                    Firebase Auth UID
                  </label>
                  <input
                    id="admin-uid"
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="e.g. a1b2c3d4e5f6..."
                    className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-label"
                    className="block font-mono text-xs text-[var(--text-muted)] mb-1"
                  >
                    Editor Display Label
                  </label>
                  <input
                    id="admin-label"
                    type="text"
                    required
                    value={newAdminLabel}
                    onChange={(e) => setNewAdminLabel(e.target.value)}
                    placeholder="e.g. Sphinx Cryptography Lead"
                    className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-email"
                    className="block font-mono text-xs text-[var(--text-muted)] mb-1"
                  >
                    Google Account Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="editor@sphinxfnd.org"
                    className="w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={addingAdmin}
                  className="w-full py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950 hover:opacity-90 cursor-pointer disabled:opacity-50"
                >
                  {addingAdmin ? 'Granting Access...' : 'Add Administrator'}
                </button>
              </form>

              <div className="lg:col-span-7 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[var(--accent-cyan)]" />
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                      Authorized Administrators
                    </h2>
                  </div>
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      Primary Super Admin
                    </p>
                    <p className="font-mono text-xs text-[var(--text-muted)]">
                      {BOOTSTRAPPED_ADMIN_EMAIL}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[var(--accent-cyan)]">Bootstrapped</span>
                </div>

                {adminsLoading ? (
                  <p className="text-xs text-[var(--text-muted)] py-4">Loading...</p>
                ) : admins.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-4">
                    No delegated editors added yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {admins.map((admin) => (
                      <div
                        key={admin.uid}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {admin.label}
                          </p>
                          <p className="font-mono text-xs text-[var(--text-secondary)]">
                            {admin.email}
                          </p>
                          <p className="font-mono text-[11px] text-[var(--text-muted)]">
                            UID: {admin.uid}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveAdmin(admin.uid)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded border border-red-500/40 text-red-400 hover:bg-red-500/10 cursor-pointer self-start sm:self-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Revoke</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
