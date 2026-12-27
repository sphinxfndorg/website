import { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ThemeProvider } from './context/ThemeContext';
import { LanguageProvider } from './context/LanguageContext';
import { CookieConsentProvider } from './context/CookieConsentContext';
import { FirebaseAuthProvider } from './context/FirebaseAuthContext';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ProtocolPage } from './pages/ProtocolPage';
import { TechnologyPage } from './pages/TechnologyPage';
import { SpifPage } from './pages/SpifPage';
import { EcosystemPage } from './pages/EcosystemPage';
import { NetworkPage } from './pages/NetworkPage';
import { ExplorerPage } from './pages/ExplorerPage';
import { SpxPage } from './pages/SpxPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { FoundationPage } from './pages/FoundationPage';
import { ResourcesPage } from './pages/ResourcesPage';
import { BlogPage } from './pages/BlogPage';
import { BlogDetailPage } from './pages/BlogDetailPage';
import { DevelopersPage } from './pages/DevelopersPage';
import { SecurityPage } from './pages/SecurityPage';
import { CommunityPage } from './pages/CommunityPage';
import { LegalPage } from './pages/LegalPage';
import { DownloadsPage } from './pages/DownloadsPage';
import { investorPortalLoginUrl } from './config/brand';

function AuthRedirect({ register = false, admin = false }: { register?: boolean; admin?: boolean }) {
  const target = admin
    ? `https://${window.location.hostname.includes('staging') ? 'treasury-staging' : 'treasury'}.sphinxfnd.org/login`
    : investorPortalLoginUrl().replace(/\/login$/, register ? '/register' : '/login');
  useEffect(() => {
    window.location.replace(target);
  }, [target]);
  return <div className="min-h-[50vh] bg-[var(--bg-canvas)]" aria-label="Redirecting to account access" />;
}

function NotFoundPage() {
  return (
    <section className="py-24">
      <div className="max-w-xl mx-auto px-4 text-center space-y-4">
        <p className="font-mono text-xs uppercase tracking-widest text-[var(--accent-cyan)]">404</p>
        <h1 className="text-3xl font-semibold text-[var(--text-primary)]">Page Not Found</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          The requested route does not exist on Sphinx Protocol.
        </p>
        <Link
          to="/"
          className="inline-block px-5 py-2.5 text-sm font-semibold rounded-md bg-[var(--accent-cyan)] text-slate-950"
        >
          Return Home
        </Link>
      </div>
    </section>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <LanguageProvider>
          <CookieConsentProvider>
            <FirebaseAuthProvider>
              <BrowserRouter>
                <Layout>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/protocol" element={<ProtocolPage />} />
                    <Route path="/technology" element={<TechnologyPage />} />
                    <Route path="/spif" element={<SpifPage />} />
                    <Route path="/ecosystem" element={<EcosystemPage />} />
                    <Route path="/network" element={<NetworkPage />} />
                    <Route path="/explorer" element={<ExplorerPage />} />
                    <Route path="/spx" element={<SpxPage />} />
                    <Route path="/roadmap" element={<RoadmapPage />} />
                    <Route path="/foundation" element={<FoundationPage />} />
                    <Route path="/resources" element={<ResourcesPage />} />
                    <Route path="/downloads" element={<DownloadsPage />} />
                    <Route path="/blog" element={<BlogPage />} />
                    <Route path="/blog/:slug" element={<BlogDetailPage />} />
                    <Route path="/developers" element={<DevelopersPage />} />
                    <Route path="/security" element={<SecurityPage />} />
                    <Route path="/community" element={<CommunityPage />} />
                    <Route path="/login" element={<AuthRedirect />} />
                    <Route path="/register" element={<AuthRedirect register />} />
                    <Route path="/portal" element={<AuthRedirect />} />
                    <Route path="/admin" element={<AuthRedirect admin />} />
                    <Route path="/legal/privacy" element={<LegalPage type="privacy" />} />
                    <Route path="/legal/cookies" element={<LegalPage type="cookies" />} />
                    <Route path="/legal/terms" element={<LegalPage type="terms" />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Layout>
              </BrowserRouter>
            </FirebaseAuthProvider>
          </CookieConsentProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
