import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { CartProvider } from './contexts/CartContext';
import { CurrencyProvider } from './contexts/CurrencyContext';
import { LanguageProvider } from './contexts/LanguageContext';
import Header from './components/common/Header';
import Footer from './components/common/Footer';
import ContactSection from './components/common/ContactSection';
import MessageFloatingIcon from './components/common/MessageFloatingIcon';
import Home from './pages/Home';
import Login from './pages/Login';
import ProductCatalog from './pages/ProductCatalog';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import CheckoutPage from './pages/CheckoutPage';
import OrderSuccessPage from './pages/OrderSuccessPage';
import Payment from './pages/Payment';
import About from './pages/About';
import Gallery from './pages/Gallery';
import ProductCardDemo from './components/demo/ProductCardDemo';
import AdminDashboard from './pages/admin/AdminDashboard';
import Account from './pages/Account';

// Import route protection components
import ProtectedRoute from './components/auth/ProtectedRoute';
import RoleBasedRoute from './components/auth/RoleBasedRoute';
import AdminRoute from './components/auth/AdminRoute';

import './styles/globals.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/account.css';
import './styles/configurator.css';
import './styles/gallery.css';
import './styles/custom.css';

// Background Image Handler Component
function BackgroundImageHandler() {
    useEffect(() => {
        const applyBackgroundImage = async (backgroundImageData = null) => {
            try {
                let data;
                
                if (backgroundImageData) {
                    data = backgroundImageData;
                } else {
                    const response = await fetch('http://localhost:5000/api/theme/active');
                    data = await response.json();
                }
                
                // Create a style element to ensure highest priority
                const styleId = 'theme-background-style';
                let styleElement = document.getElementById(styleId);
                
                if (!styleElement) {
                    styleElement = document.createElement('style');
                    styleElement.id = styleId;
                    document.head.appendChild(styleElement);
                }
                
                if (data.backgroundImage) {
                    const fullImageUrl = data.backgroundImage.startsWith('http') 
                        ? data.backgroundImage 
                        : `http://localhost:5000${data.backgroundImage}`;
                    
                    // Apply background image with highest CSS specificity
                    styleElement.textContent = `
                        html, body {
                            background-image: url('${fullImageUrl}') !important;
                            background-size: cover !important;
                            background-position: center !important;
                            background-repeat: no-repeat !important;
                            background-attachment: fixed !important;
                            background-color: transparent !important;
                            min-height: 100vh !important;
                        }
                        
                        html::before, body::before {
                            content: '';
                            position: fixed;
                            top: 0;
                            left: 0;
                            width: 100%;
                            height: 100%;
                            background: rgba(0, 0, 0, 0.3);
                            z-index: -9999;
                            pointer-events: none;
                        }
                    `;
                    
                    console.log('Background image applied via style element:', fullImageUrl);
                } else {
                    // Remove background image
                    styleElement.textContent = '';
                    console.log('Background image removed');
                }
            } catch (error) {
                console.error('Error applying background image:', error);
            }
        };
        
        // Apply background image on component mount
        applyBackgroundImage();
        
        // Listen for background image updates
        const handleBackgroundUpdate = (event) => {
            applyBackgroundImage(event.detail);
        };
        
        window.addEventListener('backgroundImageUpdate', handleBackgroundUpdate);
        
        // Cleanup
        return () => {
            window.removeEventListener('backgroundImageUpdate', handleBackgroundUpdate);
        };
    }, []);
    
    return null; // This component doesn't render anything
}

// Layout component to conditionally render Header and Footer
function Layout({ children }) {
    const location = useLocation();
    const isAdminRoute = location.pathname.startsWith('/admin');

    return (
        <div className="App">
            <BackgroundImageHandler />
            {!isAdminRoute && <Header />}
            {!isAdminRoute && <MessageFloatingIcon />}
            <main>
                {children}
            </main>
            {!isAdminRoute && <ContactSection />}
            {!isAdminRoute && <Footer />}
        </div>
    );
}

// Wrapper to inject userId from AuthProvider to CartProvider
function CartProviderWithUserId({ children }) {
    const { user } = useAuth();
    const userId = user?.id || 'guest';
    return <CartProvider userId={userId}>{children}</CartProvider>;
}

function App() {
    return (
        <AuthProvider>
            <CurrencyProvider>
                <LanguageProvider>
                    <CartProviderWithUserId>
                        <Router>
                            <Layout>
                                <Routes>
                                    {/* Public Routes - Accessible to all users */}
                                    <Route path="/" element={<Home />} />
                                    <Route path="/login" element={<Login />} />
                                    <Route path="/products" element={<ProductCatalog />} />
                                    <Route path="/product/:id" element={<ProductDetail />} />
                                    <Route path="/products/:id" element={<ProductDetail />} />
                                    <Route path="/about" element={<About />} />
                                    <Route path="/gallery" element={<Gallery />} />
                                    <Route path="/demo" element={<ProductCardDemo />} />

                                    {/* Protected Routes - Require authentication */}
                                    <Route
                                        path="/cart"
                                        element={
                                            <ProtectedRoute>
                                                <Cart />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/checkout"
                                        element={<CheckoutPage />}
                                    />
                                    <Route
                                        path="/order-success"
                                        element={
                                            <ProtectedRoute>
                                                <OrderSuccessPage />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/payment"
                                        element={
                                            <ProtectedRoute>
                                                <Payment />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/account"
                                        element={
                                            <ProtectedRoute>
                                                <Account />
                                            </ProtectedRoute>
                                        }
                                    />

                                    {/* Admin Routes - Require Employee or Admin role */}
                                    <Route
                                        path="/admin"
                                        element={
                                            <AdminRoute allowEmployee={true}>
                                                <AdminDashboard />
                                            </AdminRoute>
                                        }
                                    />
                                    {/* Admin sub-routes - redirect to main admin with tab parameter */}
                                    <Route
                                        path="/admin/orders"
                                        element={<Navigate to="/admin?tab=orders" replace />}
                                    />
                                    <Route
                                        path="/admin/inventory"
                                        element={<Navigate to="/admin?tab=inventory" replace />}
                                    />
                                    <Route
                                        path="/admin/products"
                                        element={<Navigate to="/admin?tab=products" replace />}
                                    />
                                    <Route
                                        path="/admin/suppliers"
                                        element={<Navigate to="/admin?tab=suppliers" replace />}
                                    />
                                    <Route
                                        path="/admin/users"
                                        element={<Navigate to="/admin?tab=users" replace />}
                                    />
                                    <Route
                                        path="/admin/analytics"
                                        element={<Navigate to="/admin?tab=analytics" replace />}
                                    />
                                </Routes>
                            </Layout>
                        </Router>
                    </CartProviderWithUserId>
                </LanguageProvider>
            </CurrencyProvider>
        </AuthProvider>
    );
}

export default App;