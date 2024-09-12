import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import FormMpe from './pages/FormMpe';
import FormMetro from './pages/FormMetro';
import TableMpeMetro from './pages/TableMpeMetro/TableMpeMetro';
import TableMetroMpe from './pages/TableMetroMpe/TableMetroMpe';
import './App.css';
import Navbar from './layout/Navbar';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Login from './pages/Login';
import ProtectedRoute from './layout/ProtectedRoute';
import { AuthProvider } from './services/auth';
import { SpeedInsights } from '@vercel/speed-insights/react';

function App() {
  return (
    <div>
      <AuthProvider>
        <Router>
          <Navbar />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <TableMpeMetro />
                </ProtectedRoute>
              }
            />
            <Route
              path="/metro"
              element={
                <ProtectedRoute>
                  <TableMetroMpe />
                </ProtectedRoute>
              }
            />
            <Route
              path="/new"
              element={
                <ProtectedRoute>
                  <FormMpe />
                </ProtectedRoute>
              }
            />
            <Route
              path="/metro/new"
              element={
                <ProtectedRoute>
                  <FormMetro />
                </ProtectedRoute>
              }
            />
          </Routes>
          <ToastContainer />
        </Router>
        <SpeedInsights />
      </AuthProvider>
    </div>
  );
}

export default App;
