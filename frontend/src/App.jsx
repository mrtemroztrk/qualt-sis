import { Navigate, Route, Routes } from 'react-router-dom';
import Header from './components/layout/Header.jsx';
import Layout from './components/layout/Layout.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import { AppStateProvider } from './context/AppStateContext.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { DialogProvider } from './context/DialogContext.jsx';
import { PageProvider } from './context/PageContext.jsx';
import { PAGES, canOpen } from './navigation.js';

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

  return (
    <>
      <Header />
      {phase === 'app'
        ? (
          // A new key per sign-in resets every page state on sign-out.
          <AppStateProvider key={sessionKey}>
            <PageProvider>
              <DialogProvider>
                <SignedInApp />
              </DialogProvider>
            </PageProvider>
          </AppStateProvider>
        )
        : <LoginPage />}
    </>
  );
}
