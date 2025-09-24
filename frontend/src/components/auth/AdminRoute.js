import React from 'react';
import { Navigate } from 'react-router-dom';

const AdminRoute = ({ children }) => {
  // For now, always allow access. In a real app, you'd check admin status
  const isAdmin = true;
  
  return isAdmin ? children : <Navigate to="/" replace />;
};

export default AdminRoute; 