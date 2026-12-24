import { lazy, type ReactNode, Suspense, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import NotFound from '@/pages/not-found';
import Home from '@/pages/home';
import RoomPage from '@/pages/room';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { mountGameAudio } from '@/lib/sound';

const Help = lazy(() => import('@/pages/help'));
const queryClient = new QueryClient();

function Router() {
  return (
    <RoutedErrorBoundary>
      <Suspense fallback={null}>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/salon/:code" component={RoomPage} />
        <Route path="/aide" component={Help} />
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
  useEffect(() => mountGameAudio(), []);
  return (
    <QueryClientProvider client={queryClient}>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
    </QueryClientProvider>
  );
}

export default App;
