import React from 'react';
import { Navigate } from 'react-router-dom';

const RoleBasedRoute = ({ children, requiredRole }) => {
  // For now, always allow access. In a real app, you'd check user role
  const userRole = 'admin';
  
  return userRole === requiredRole ? children : <Navigate to="/" replace />;
};

export default RoleBasedRoute; 