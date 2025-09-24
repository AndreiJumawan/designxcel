import React, { useEffect, useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import paymentService from '../services/paymentService';
import './OrderSuccessPage.css';

const OrderSuccessPage = () => {
    const { orderId } = useParams();
    const location = useLocation();
    const { order, message, paymentStatus, paymentMethod } = location.state || {};
    const [paymentDetails, setPaymentDetails] = useState(null);

    useEffect(() => {
        // Track successful order completion
        if (order) {
            console.log('Order completed successfully:', {
                orderId: order.id || orderId,
                amount: order.total_amount,
                paymentStatus,
                paymentMethod
            });

            // Set payment details for display
            if (paymentStatus && paymentMethod) {
                setPaymentDetails({
                    status: paymentStatus,
                    method: paymentMethod,
                    completedAt: new Date().toISOString()
                });
            }
        } else {
            // Set default payment details even if order is not available
            setPaymentDetails({
                status: 'completed',
                method: paymentMethod || 'card',
                completedAt: new Date().toISOString()
            });
        }
    }, [order, orderId, paymentStatus, paymentMethod]);

    return (
        <div className="order-success-page">
            <div className="success-container">
                {/* Success Header */}
                <div className="success-header">
                    <div className="success-icon">
                        <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <circle cx="32" cy="32" r="30" fill="#059669" stroke="#047857" strokeWidth="2"/>
                            <path d="M20 32L28 40L44 24" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                    </div>
                    <h1 className="success-title">Order Confirmed!</h1>
                    <p className="success-subtitle">
                        {message || 'Thank you for your order. We will process your order shortly.'}
                    </p>
                </div>

                {/* Next Steps */}
                <div className="next-steps">
                    <h3>What's Next?</h3>
                    <div className="steps-grid">
                        <div className="step-item">
                            <div className="step-icon">📧</div>
                            <div className="step-content">
                                <h4>Order Confirmation</h4>
                                <p>You'll receive an email confirmation with your order details shortly.</p>
                            </div>
                        </div>
                        <div className="step-item">
                            <div className="step-icon">📦</div>
                            <div className="step-content">
                                <h4>Processing</h4>
                                <p>We'll start processing your order and prepare it for shipment.</p>
                            </div>
                        </div>
                        <div className="step-item">
                            <div className="step-icon">🚚</div>
                            <div className="step-content">
                                <h4>Shipping</h4>
                                <p>You'll receive tracking information once your order ships.</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="success-actions">
                    <Link to="/products" className="btn btn-primary">
                        Continue Shopping
                    </Link>
                    <Link to="/orders" className="btn btn-secondary">
                        View Orders
                    </Link>
                </div>

                {/* Support Information */}
                <div className="support-info">
                    <p>
                        Need help with your order? 
                        <Link to="/contact" className="support-link"> Contact our support team</Link>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default OrderSuccessPage;
