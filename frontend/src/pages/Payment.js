import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import stripeService from '../services/stripeService';

const Payment = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();
    const [activeTab, setActiveTab] = useState('e_wallets');
    const [loading, setLoading] = useState(false);
    const [showConfirmation, setShowConfirmation] = useState(false);

    // Get checked items and shipping info from location.state (from CheckoutPage.js), fallback to all cart items
    const checkedItems = (location.state && Array.isArray(location.state.items) && location.state.items.length > 0)
        ? location.state.items
        : JSON.parse(localStorage.getItem('cart') || '[]');
    
    // Get shipping information from checkout
    const shippingMethod = location.state?.shippingMethod || 'pickup';
    const shippingCost = location.state?.shippingCost || 0;
    const deliveryType = location.state?.deliveryType || 'pickup';
    const pickupDate = location.state?.pickupDate || null;

    // Format price in PHP
    const formatPrice = (price) => {
        return new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: 'PHP'
        }).format(price);
    };

    // Cash on Delivery has been removed

    const handleEWalletPayment = async () => {
        setLoading(true);
        try {
            // Get customer email from user context or localStorage
            const customerEmail = user?.email || JSON.parse(localStorage.getItem('user') || '{}').email;
            
            if (!customerEmail) {
                alert('Please log in to proceed with payment.');
                navigate('/login');
                return;
            }

            // Prepare items for Stripe checkout
            const itemsForStripe = checkedItems.map(item => ({
                name: item.product?.name || 'Product',
                quantity: item.quantity,
                price: item.price,
                id: item.product?.id || item.product?.ProductID,
                variationId: item.product?.selectedVariation?.id || null,
                variationName: item.product?.selectedVariation?.name || null,
                useOriginalProduct: item.product?.useOriginalProduct || false
            }));
            
            // Add shipping as a line item if there's a shipping cost
            if (shippingCost > 0) {
                itemsForStripe.push({
                    name: `Shipping - ${deliveryType === 'pickup' ? 'Pick up' : 'Delivery'}`,
                    quantity: 1,
                    price: shippingCost,
                    id: 'shipping'
                });
            }
            
            console.log('Creating Stripe checkout session:', { 
                items: itemsForStripe, 
                email: customerEmail,
                deliveryType: deliveryType,
                shippingCost: shippingCost
            });
            
            // Clear the cart before redirecting to Stripe (cart will be cleared by webhook after successful payment)
            localStorage.removeItem(`shopping-cart-${user?.id || 'guest'}`);
            
            // Use Stripe service to create checkout session and redirect
            await stripeService.createCheckoutSession(
                itemsForStripe,
                customerEmail,
                'E-Wallet',
                { deliveryType, pickupDate, shippingCost }
            );
            
        } catch (error) {
            console.error('E-Wallet payment error:', error);
            alert('Payment setup failed. Please try again: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="payment-methods-page">
            <div className="container">
                {/* Order Summary for Checked Items */}
                <div className="order-summary" style={{ marginBottom: 32, background: '#fffbe7', borderRadius: 12, padding: 24, boxShadow: '0 2px 8px rgba(240,178,27,0.08)' }}>
                    <h2 style={{ fontSize: '1.3rem', marginBottom: 16 }}>Order Summary</h2>
                    {checkedItems.length === 0 ? (
                        <div>No items selected for payment.</div>
                    ) : (
                        <>
                            {checkedItems.map(item => (
                                <div key={item.id} style={{ marginBottom: 12 }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                                        <div style={{ fontWeight: 500 }}>{item.product?.name || 'Product'}</div>
                                        <div style={{ fontWeight: 600 }}>{formatPrice(item.price * item.quantity)}</div>
                                    </div>
                                    {/* Variant information */}
                                    <div style={{ marginBottom: 4 }}>
                                        {item.product && (item.product.useOriginalProduct || !item.product.selectedVariation) ? (
                                            <span style={{ 
                                                background: '#f0f0f0', 
                                                color: '#666', 
                                                padding: '2px 8px', 
                                                borderRadius: 12, 
                                                fontSize: '0.8rem',
                                                fontWeight: 500
                                            }}>Standard</span>
                                        ) : item.product && item.product.selectedVariation ? (
                                            <span style={{ 
                                                background: '#e3f2fd', 
                                                color: '#1976d2', 
                                                padding: '2px 8px', 
                                                borderRadius: 12, 
                                                fontSize: '0.8rem',
                                                fontWeight: 500
                                            }}>
                                                Variant: {item.product.selectedVariation.name}
                                                {item.product.selectedVariation.color ? ` · ${item.product.selectedVariation.color}` : ''}
                                            </span>
                                        ) : null}
                                    </div>
                                    <div style={{ color: '#888', fontSize: '0.9rem' }}>Qty: {item.quantity}</div>
                                </div>
                            ))}
                            <hr style={{ margin: '16px 0' }} />
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 700, fontSize: 18 }}>
                                <span>Total:</span>
                                <span>{formatPrice(checkedItems.reduce((sum, item) => sum + (item.price * item.quantity), 0))}</span>
                            </div>
                        </>
                    )}
                </div>

                {/* Header Section */}
                <div className="payment-header">
                    <h1>Payment Methods</h1>
                    <div className="header-underline"></div>
                    <p>Choose from our wide range of secure payment options for a seamless shopping experience</p>
                </div>

                {/* Payment Tabs */}
                <div className="payment-tabs">
                    <button
                        className={`payment-tab ${activeTab === 'e_wallets' ? 'active' : ''}`}
                        onClick={() => setActiveTab('e_wallets')}
                    >
                        E-Wallets
                    </button>
                    <button
                        className={`payment-tab ${activeTab === 'online_banking' ? 'active' : ''}`}
                        onClick={() => setActiveTab('online_banking')}
                    >
                        Online Banking
                    </button>
                </div>

                {/* Payment Content */}
                <div className="payment-content">
                    {/* Cash on Delivery removed */}

                    {activeTab === 'e_wallets' && (
                        <div className="payment-section">
                            <div className="payment-main">
                                <h2>E-Wallets</h2>
                                <p>Pay quickly and securely using your preferred digital wallet. Fast, convenient, and secure transactions.</p>

                                <div className="payment-features">
                                    <div className="feature-item">
                                        <span className="feature-icon"></span>
                                        <span>Instant payments</span>
                                    </div>
                                    <div className="feature-item">
                                        <span className="feature-icon"></span>
                                        <span>Mobile-friendly</span>
                                    </div>
                                    <div className="feature-item">
                                        <span className="feature-icon"></span>
                                        <span>Encrypted transactions</span>
                                    </div>
                                    <div className="feature-item">
                                        <span className="feature-icon"></span>
                                        <span>No additional fees</span>
                                    </div>
                                </div>
                            </div>

                            <div className="security-features">
                                <h3>Security Features</h3>

                                <div className="security-item">
                                    <div className="security-icon">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                            <path d="M12 1L3 5V11C3 16.55 6.84 21.74 12 23C17.16 21.74 21 16.55 21 11V5L12 1Z" fill="#F0B21B"/>
                                            <path d="M9 12L11 14L15 10" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                        </svg>
                                    </div>
                                    <div className="security-info">
                                        <h4>Secure Authentication</h4>
                                        <p>Multi-factor authentication for enhanced account security</p>
                                    </div>
                                </div>

                                <div className="security-item">
                                    <div className="security-icon">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                            <circle cx="12" cy="12" r="10" fill="#F0B21B"/>
                                            <path d="M12 6V12L16 14" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                        </svg>
                                    </div>
                                    <div className="security-info">
                                        <h4>Real-time Protection</h4>
                                        <p>Advanced fraud detection and prevention systems</p>
                                    </div>
                                </div>
                            </div>
                            {/* Proceed Button for E-Wallets */}
                            <div style={{ textAlign: 'right', marginTop: 24 }}>
                                <button 
                                    className="btn-primary" 
                                    style={{ minWidth: 140, padding: '12px 32px', fontWeight: 600, fontSize: 16 }} 
                                    onClick={handleEWalletPayment}
                                    disabled={loading || checkedItems.length === 0}
                                >
                                    {loading ? 'Processing...' : 'Proceed to Payment'}
                                </button>
                            </div>
                        </div>
                    )}

                    {activeTab === 'online_banking' && (
                        <div className="payment-section">
                            <div className="payment-main">
                                <h2>Online Banking</h2>
                                <p>Pay directly from your bank account with secure online banking. Trusted by millions of customers worldwide.</p>

                                <div className="payment-features">
                                    <div className="feature-item">
                                        <span className="feature-icon"></span>
                                        <span>Direct bank transfer</span>
                                    </div>
                                    <div className="feature-item">
                                        <span className="feature-icon"></span>
                                        <span>Bank-level security</span>
                                    </div>
                                    <div className="feature-item">
                                        <span className="feature-icon"></span>
                                        <span>Instant verification</span>
                                    </div>
                                    <div className="feature-item">
                                        <span className="feature-icon"></span>
                                        <span>No card required</span>
                                    </div>
                                </div>
                            </div>

                            <div className="security-features">
                                <h3>Security Features</h3>

                                <div className="security-item">
                                    <div className="security-icon">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                            <path d="M12 1L3 5V11C3 16.55 6.84 21.74 12 23C17.16 21.74 21 16.55 21 11V5L12 1Z" fill="#F0B21B"/>
                                            <path d="M9 12L11 14L15 10" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                        </svg>
                                    </div>
                                    <div className="security-info">
                                        <h4>Bank-Grade Encryption</h4>
                                        <p>Your banking information is protected with military-grade encryption</p>
                                    </div>
                                </div>

                                <div className="security-item">
                                    <div className="security-icon">
                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                            <circle cx="12" cy="12" r="10" fill="#F0B21B"/>
                                            <path d="M12 6V12L16 14" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                        </svg>
                                    </div>
                                    <div className="security-info">
                                        <h4>Secure Connection</h4>
                                        <p>Direct connection to your bank's secure servers</p>
                                    </div>
                                </div>
                            </div>
                            {/* Proceed Button for Online Banking */}
                            <div style={{ textAlign: 'right', marginTop: 24 }}>
                                <button 
                                    className="btn-primary" 
                                    style={{ minWidth: 140, padding: '12px 32px', fontWeight: 600, fontSize: 16 }} 
                                    onClick={async () => {
                                        setLoading(true);
                                        try {
                                            const customerEmail = user?.email || JSON.parse(localStorage.getItem('user') || '{}').email;
                                            if (!customerEmail) {
                                                alert('Please log in to proceed with payment.');
                                                navigate('/login');
                                                return;
                                            }
                                            const itemsForStripe = checkedItems.map(item => ({
                                                name: item.product?.name || 'Product',
                                                quantity: item.quantity,
                                                price: item.price,
                                                id: item.product?.id || item.product?.ProductID,
                                                variationId: item.product?.selectedVariation?.id || null,
                                                variationName: item.product?.selectedVariation?.name || null,
                                                useOriginalProduct: item.product?.useOriginalProduct || false
                                            }));
                                            if (shippingCost > 0) {
                                                itemsForStripe.push({
                                                    name: `Shipping - ${deliveryType === 'pickup' ? 'Pick up' : 'Delivery'}`,
                                                    quantity: 1,
                                                    price: shippingCost,
                                                    id: 'shipping'
                                                });
                                            }
                                            // Redirect to Stripe with Online banking payment method tag
                                            await stripeService.createCheckoutSession(
                                                itemsForStripe,
                                                customerEmail,
                                                'Online banking',
                                                { deliveryType, pickupDate, shippingCost }
                                            );
                                        } catch (error) {
                                            console.error('Online banking payment error:', error);
                                            alert('Payment setup failed. Please try again: ' + error.message);
                                        } finally {
                                            setLoading(false);
                                        }
                                    }}
                                >
                                    {loading ? 'Processing...' : 'Proceed to Payment'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Cash on Delivery modal removed */}
        </div>
    );
};

export default Payment;
