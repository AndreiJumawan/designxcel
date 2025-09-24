import React from 'react';
import { Navigate } from 'react-router-dom';

const ProtectedRoute = ({ children }) => {
  // For now, always allow access. In a real app, you'd check authentication
  const isAuthenticated = true;
  
  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

export default ProtectedRoute; 