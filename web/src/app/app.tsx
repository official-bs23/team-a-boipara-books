import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { SignInPage } from '../features/sign-in/sign-in-page';
import { Layout } from './layout';
import { screensFor } from './screens';
import { useSession } from './session';

/** Signed out: only the sign-in page. Signed in: the pages of the person's role; any other path goes to Today. */
export function App() {
  const { me } = useSession();
  const location = useLocation();
  if (me === undefined) return null;
  if (me === null) {
    return (
      <Routes>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="*" element={<Navigate to="/sign-in" replace state={{ from: location.pathname }} />} />
      </Routes>
    );
  }
  const { from = '/' } = (location.state ?? {}) as { from?: string };
  return (
    <Routes>
      <Route path="/sign-in" element={<Navigate to={from} replace />} />
      <Route element={<Layout />}>
        {screensFor(me.role).map(({ path, page }) => (
          <Route key={path} path={path} element={page} />
        ))}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
