import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import Workspace from './pages/Workspace';
import SettingsPage from './pages/SettingsPage';
import CaptionsPage from './pages/CaptionsPage';
import ExtensionPage from './pages/ExtensionPage';
import LoginPage from './pages/LoginPage';
import LegalPage from './pages/LegalPage';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Landing />} />
        <Route path="workspace" element={<Workspace />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="captions" element={<CaptionsPage />} />
        <Route path="extension" element={<ExtensionPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="privacy" element={<LegalPage page="privacy" />} />
        <Route path="cookies" element={<LegalPage page="cookies" />} />
        <Route path="terms" element={<LegalPage page="terms" />} />
        <Route path="accessibility-statement" element={<LegalPage page="accessibility" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
