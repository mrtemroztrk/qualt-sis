import { Navigate, Route, Routes } from 'react-router-dom';
import Header from './components/layout/Header.jsx';
import Layout from './components/layout/Layout.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import { AppStateProvider } from './context/AppStateContext.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { DialogProvider } from './context/DialogContext.jsx';
import { PageProvider } from './context/PageContext.jsx';
import { PAGES, canOpen } from './navigation.js';
import TourProvider from './tours/TourProvider.jsx';

function SignedInApp() {
  const { is } = useAuth();

  return (
    <Routes>
      <Route element={<Layout />}>
        {Object.entries(PAGES).map(([id, page]) => {
          const Page = page.component;
          return (
            <Route
              key={id}
              path={page.path}
              element={canOpen(id, is) ? <Page /> : <Navigate to="/overview" replace />}
            />
          );
        })}
        <Route path="*" element={<Navigate to="/overview" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  const { phase, sessionKey } = useAuth();

  if (phase !== 'app') return <><Header /><LoginPage /></>;

  // A new key per sign-in resets the tour and every page on sign-out.
  return (
    <TourProvider key={sessionKey}>
      <Header />
      <AppStateProvider>
        <PageProvider>
          <DialogProvider>
            <SignedInApp />
          </DialogProvider>
        </PageProvider>
      </AppStateProvider>
    </TourProvider>
  );
}
