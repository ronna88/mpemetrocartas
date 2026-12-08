import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { DIRECTIONS } from './config/directions';
import ProtectedLayout from './layout/ProtectedLayout';
import LettersPage from './pages/LettersPage';
import LoginPage from './pages/LoginPage';
import { AuthProvider } from './services/auth';

const { mpe, metro } = DIRECTIONS;

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedLayout />}>
            <Route path={mpe.path} element={<LettersPage key="mpe" direction={mpe} />} />
            <Route path={mpe.newPath} element={<LettersPage key="mpe" direction={mpe} startWithNewLetter />} />
            <Route path={metro.path} element={<LettersPage key="metro" direction={metro} />} />
            <Route path={metro.newPath} element={<LettersPage key="metro" direction={metro} startWithNewLetter />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastContainer position="bottom-right" />
      </BrowserRouter>
      <SpeedInsights />
    </AuthProvider>
  );
}
