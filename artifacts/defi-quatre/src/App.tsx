import { lazy, type ReactNode, Suspense, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import NotFound from '@/pages/not-found';
import Home from '@/pages/home';
import RoomPage from '@/pages/room';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { mountGameAudio } from '@/lib/sound';
import { getLang, onLangChange } from '@/lib/i18n';

const Help = lazy(() => import('@/pages/help'));
const Account = lazy(() => import('@/pages/account'));
const queryClient = new QueryClient();

function Router() {
  return (
    <RoutedErrorBoundary>
      <Suspense fallback={null}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/salon/:code" component={RoomPage} />
        <Route path="/aide" component={Help} />
        <Route path="/compte" component={Account} />
        <Route component={NotFound} />
      </Switch>
      </Suspense>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  const [lang, setCurrent] = useState(getLang);
  useEffect(() => mountGameAudio(), []);
  useEffect(() => onLangChange(setCurrent), []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return (
    <QueryClientProvider client={queryClient}>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          {/* Every text is read again when the language changes. */}
          <Router key={lang} />
        </WouterRouter>
        <Toaster />
    </QueryClientProvider>
  );
}

export default App;
