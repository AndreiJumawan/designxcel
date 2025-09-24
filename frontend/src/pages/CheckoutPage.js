import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useCart } from '../contexts/CartContext';
import './CheckoutPage.css';
import { useAuth } from '../hooks/useAuth';
import ConfirmationModal from '../components/modals/ConfirmationModal';
import apiClient from '../services/apiClient';

// Modern SVG Icons
const ShippingIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M3 7V17C3 18.1046 3.89543 19 5 19H19C20.1046 19 21 18.1046 21 17V10H17L15 7H3Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M3 7L5 5H13L15 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <circle cx="7.5" cy="15.5" r="1.5" stroke="currentColor" strokeWidth="2"/>
        <circle cx="16.5" cy="15.5" r="1.5" stroke="currentColor" strokeWidth="2"/>
    </svg>
);

const TruckIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 3H1V16H16V3Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M16 8H20L23 11V16H16V8Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <circle cx="5.5" cy="18.5" r="2.5" stroke="currentColor" strokeWidth="2"/>
        <circle cx="18.5" cy="18.5" r="2.5" stroke="currentColor" strokeWidth="2"/>
    </svg>
);

const InfoIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
        <path d="M12 16V12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M12 8H12.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
);

const PaymentIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="1" y="4" width="22" height="16" rx="2" ry="2" stroke="currentColor" strokeWidth="2"/>
        <line x1="1" y1="10" x2="23" y2="10" stroke="currentColor" strokeWidth="2"/>
    </svg>
);

const CartIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="8" cy="21" r="1" stroke="currentColor" strokeWidth="2"/>
        <circle cx="19" cy="21" r="1" stroke="currentColor" strokeWidth="2"/>
        <path d="M2.05 2.05H4L6.2 12.2C6.37 13.37 7.39 14.2 8.6 14.2H19.4C20.61 14.2 21.63 13.37 21.8 12.2L23 6H6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
);

// Removed BankIcon and CreditCardIcon along with Payment Method section

const CheckoutPage = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { items: cartItems, getSubtotal, getTax, getShipping, getTotal, clearCart } = useCart();
    const { user } = useAuth();
    
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    // Removed paymentMethod UI selection
    const [showTermsModal, setShowTermsModal] = useState(false);
    const [termsChecked, setTermsChecked] = useState(false);
    const [defaultAddress, setDefaultAddress] = useState(null);
    const [addressLoading, setAddressLoading] = useState(true);
    const [publicTerms, setPublicTerms] = useState(null);
    const [deliveryRates, setDeliveryRates] = useState([]);
    const [shippingMethod, setShippingMethod] = useState('pickup'); // 'pickup' or RateID
    const [shippingCost, setShippingCost] = useState(0);
    const [pickupDate, setPickupDate] = useState(() => {
        const today = new Date();
        return today.toISOString().split('T')[0];
    });
    
    // Fetch default address from Address Book
    useEffect(() => {
        const fetchDefaultAddress = async () => {
            setAddressLoading(true);
            try {
                const res = await apiClient.get('/api/customer/addresses');
                if (res.success && Array.isArray(res.addresses) && res.addresses.length > 0) {
                    // Find the default address, or use the first one if no default is set
                    const defaultAddr = res.addresses.find(addr => addr.IsDefault) || res.addresses[0];
                    setDefaultAddress(defaultAddr);
                } else {
                    setDefaultAddress(null);
                }
            } catch (err) {
                console.error('Failed to fetch default address:', err);
                setDefaultAddress(null);
            } finally {
                setAddressLoading(false);
            }
        };
        
        fetchDefaultAddress();
    }, []);

    // Fetch public Terms and Conditions for frontend display
    useEffect(() => {
        let isMounted = true;
        (async () => {
            try {
                const terms = await apiClient.get('/api/terms');
                if (isMounted && terms) {
                    setPublicTerms(terms);
                }
            } catch (e) {
                // Silent fallback; frontend has default text
                console.warn('Unable to load public terms, using defaults');
            }
        })();
        return () => { isMounted = false; };
    }, []);

    // Fetch active delivery rates for checkout (public)
    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const res = await apiClient.get('/api/public/delivery-rates');
                if (mounted && res && res.success) {
                    setDeliveryRates(Array.isArray(res.rates) ? res.rates : []);
                }
            } catch (err) {
                console.warn('Failed to load delivery rates');
            }
        })();
        return () => { mounted = false; };
    }, []);

    // Update shipping cost when method or rates change
    useEffect(() => {
        if (shippingMethod === 'pickup') {
            setShippingCost(0);
            return;
        }
        const selected = deliveryRates.find(r => String(r.RateID) === String(shippingMethod));
        setShippingCost(selected ? Number(selected.Price || 0) : 0);
    }, [shippingMethod, deliveryRates]);

    // Compute min/max for pickup date (today .. today+14 days)
    const minPickupDate = (() => {
        const d = new Date();
        d.setHours(0,0,0,0);
        return d.toISOString().split('T')[0];
    })();
    const maxPickupDate = (() => {
        const d = new Date();
        d.setDate(d.getDate() + 14);
        d.setHours(0,0,0,0);
        return d.toISOString().split('T')[0];
    })();
    
    // Get address from default address or fallbacks
    const address = defaultAddress || (user && user.address) || {};
    const profile = user || {};
    
    // Compose name
    const name = profile.fullName || [address.FirstName, address.LastName].filter(Boolean).join(' ') || '';
    
    // Compose full address as multi-line (like AddressBook)
    const addressParts = [
        address.HouseNumber,
        address.Street,
        address.Barangay,
        address.City,
        address.Province,
        address.Region,
        address.PostalCode,
        address.Country || 'Philippines'
    ].filter(Boolean);
    
    // If no address parts found, show a message
    const fullAddressBlock = addressParts.length > 0 ? addressParts.join(',\n') : 'No address set. Please update your profile.';
    
    // Compose city/province/region
    const city = address.City || '';
    const province = address.Province || '';
    const region = address.Region || '';
    const barangay = address.Barangay || '';
    const postalCode = address.PostalCode || '';
    const country = address.Country || 'Philippines';
    const email = profile.email || address.Email || '';
    const phone = profile.phoneNumber || address.PhoneNumber || '';

    // Use only checked items if passed from Cart.js, otherwise use all cart items
    const items = location.state && Array.isArray(location.state.items) && location.state.items.length > 0
        ? location.state.items
        : cartItems;

    useEffect(() => {
        // Redirect if cart is empty
        if (!items || items.length === 0) {
            navigate('/cart');
        }
    }, [items, navigate]);

    const handleInputChange = (section, field, value) => {
        if (section === 'shipping') {
            // setShippingAddress(prev => ({ ...prev, [field]: value })); // Removed
        } else if (section === 'billing') {
            // setBillingAddress(prev => ({ ...prev, [field]: value })); // Removed
        }
    };

    const handlePaymentSuccess = (paymentData) => {
        console.log('Payment successful:', paymentData);
        clearCart();
        navigate('/order-confirmation', { state: { paymentData } });
    };

    const handlePaymentError = (error) => {
        console.error('Payment error:', error);
        setError('Payment failed. Please try again.');
    };

    const formatPrice = (price) => {
        return new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: 'PHP'
        }).format(price);
    };

    const handlePayNow = () => {
        setShowTermsModal(true);
    };
    const handleConfirmTerms = () => {
        setShowTermsModal(false);
        // Redirect to payment page after confirming terms, passing items and shipping info
        navigate('/payment', { 
            state: { 
                items,
                shippingMethod,
                shippingCost,
                deliveryType: shippingMethod === 'pickup' ? 'pickup' : `rate_${shippingMethod}`,
                pickupDate: shippingMethod === 'pickup' ? pickupDate : null
            } 
        });
    };

    if (!items || items.length === 0) {
        return (
            <div className="checkout-page">
                <div className="empty-cart">
                    <h2>Your cart is empty</h2>
                    <button onClick={() => navigate('/products')} className="btn btn-primary">
                        Continue Shopping
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="checkout-page">
            {showTermsModal && (
                <div className="modal-overlay">
                    <div className="modal-content">
                        <h2>{publicTerms?.checkoutTerms?.title || 'Terms and Conditions'}</h2>
                        <div style={{maxHeight: 200, overflowY: 'auto', whiteSpace: 'pre-line'}}>
                            {publicTerms?.checkoutTerms?.content || (
                                <>
                                    <p>By proceeding with this payment, you agree to our Terms and Conditions. Please read them carefully before confirming your order.</p>
                                    <ul>
                                        <li>All sales are final unless otherwise stated.</li>
                                        <li>Shipping and delivery times are estimates and may vary.</li>
                                        <li>You are responsible for providing accurate shipping information.</li>
                                        <li>For full details, please visit our Terms and Conditions page.</li>
                                    </ul>
                                </>
                            )}
                        </div>
                        <div style={{display: 'flex', alignItems: 'center', marginBottom: '1rem'}}>
                            <input
                                type="checkbox"
                                id="termsCheckbox"
                                checked={termsChecked}
                                onChange={e => setTermsChecked(e.target.checked)}
                                style={{marginRight: 8}}
                            />
                            <label htmlFor="termsCheckbox">{publicTerms?.checkoutTerms?.checkboxText || 'I have read and agree to the Terms and Conditions'}</label>
                        </div>
                        <div className="modal-actions">
                            <button 
                                onClick={() => { setShowTermsModal(false); setTermsChecked(false); }}
                                className="cancel-btn"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={handleConfirmTerms}
                                className="confirm-btn"
                                disabled={!termsChecked}
                            >
                                Confirm
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <div className="checkout-container">
                {/* Main Checkout Form */}
                <div className="checkout-form-area">
                    {error && (
                        <div className="error-alert">
                            <span className="error-icon">⚠️</span>
                            <span className="error-text">{error}</span>
                        </div>
                    )}

                    {/* Shipping Address Section */}
                    <div className="checkout-section">
                        <div className="section-header">
                            <div className="section-number">1</div>
                            <ShippingIcon />
                            <span>Shipping Address</span>
                        </div>
                        <div className="section-content">
                            {addressLoading ? (
                                <div style={{ 
                                    display: 'flex', 
                                    alignItems: 'center', 
                                    justifyContent: 'center', 
                                    padding: '20px',
                                    color: '#666'
                                }}>
                                    <div style={{ 
                                        width: '20px', 
                                        height: '20px', 
                                        border: '2px solid #f3f3f3',
                                        borderTop: '2px solid #F0B21B',
                                        borderRadius: '50%',
                                        animation: 'spin 1s linear infinite',
                                        marginRight: '10px'
                                    }}></div>
                                    Loading address...
                                </div>
                            ) : (
                                <div className="shipping-address-display">
                                    <div style={{display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 6}}>
                                        <div style={{display: 'flex', alignItems: 'center', minWidth: 90}}>
                                            <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke="#6c63ff" strokeWidth="2"/><path d="M12 16V12" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round"/><path d="M12 8H12.01" stroke="#6c63ff" strokeWidth="2" strokeLinecap="round"/></svg>
                                            <span style={{fontWeight: 600, marginLeft: 4}}>Name:</span>
                                        </div>
                                        <div>{name}</div>
                                    </div>
                                    <div style={{display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 6}}>
                                        <div style={{display: 'flex', alignItems: 'center', minWidth: 90}}>
                                            <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><path d="M21 10.5C21 16.5 12 21 12 21C12 21 3 16.5 3 10.5C3 7.18629 5.68629 4.5 9 4.5C10.6569 4.5 12 5.84315 12 7.5C12 5.84315 13.3431 4.5 15 4.5C18.3137 4.5 21 7.18629 21 10.5Z" stroke="#6c63ff" strokeWidth="2"/><circle cx="12" cy="10.5" r="2.5" stroke="#6c63ff" strokeWidth="2"/></svg>
                                            <span style={{fontWeight: 600, marginLeft: 4}}>Email:</span>
                                        </div>
                                        <div>{email}</div>
                                    </div>
                                    <div style={{display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 6}}>
                                        <div style={{display: 'flex', alignItems: 'center', minWidth: 90}}>
                                            <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><path d="M22 16.92V19A2 2 0 0 1 20 21H4A2 2 0 0 1 2 19V16.92A5 5 0 0 1 4.26 12.36L5.68 10.94A2 2 0 0 1 8.32 10.94L9.74 12.36A5 5 0 0 1 12 13.5A5 5 0 0 1 14.26 12.36L15.68 10.94A2 2 0 0 1 18.32 10.94L19.74 12.36A5 5 0 0 1 22 16.92Z" stroke="#6c63ff" strokeWidth="2"/><circle cx="12" cy="17" r="1" stroke="#6c63ff" strokeWidth="2"/></svg>
                                            <span style={{fontWeight: 600, marginLeft: 4}}>Phone:</span>
                                        </div>
                                        <div>{phone}</div>
                                    </div>
                                    <div style={{display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 6}}>
                                        <div style={{display: 'flex', alignItems: 'center', minWidth: 90}}>
                                            <svg width="18" height="18" fill="none" viewBox="0 0 24 24"><path d="M4 4H20V20H4V4Z" stroke="#6c63ff" strokeWidth="2"/><path d="M4 9H20" stroke="#6c63ff" strokeWidth="2"/><path d="M9 20V9" stroke="#6c63ff" strokeWidth="2"/></svg>
                                            <span style={{fontWeight: 600, marginLeft: 4}}>Address:</span>
                                        </div>
                                        <div style={{whiteSpace: 'pre-line', fontWeight: 500, color: '#222'}}>
                                            {addressParts.length > 0 ? addressParts.join(',\n') : 'No address set. Please update your profile.'}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Shipping Methods Section */}
                    <div className="checkout-section">
                        <div className="section-header">
                            <div className="section-number">2</div>
                            <TruckIcon />
                            <span>Shipping Methods</span>
                        </div>
                        <div className="section-content">
                            <div className="payment-methods">
                                {/* Pick up option (free) */}
                                <div
                                    className={`payment-method ${shippingMethod === 'pickup' ? 'selected' : ''}`}
                                    onClick={() => setShippingMethod('pickup')}
                                >
                                    <div className="payment-method-header">
                                        <div className="payment-method-radio"></div>
                                        <span className="payment-method-name">Pick up</span>
                                    </div>
                                    <div className="payment-method-description">
                                        Pick up your order at our store. This option is free of delivery charge.
                                    </div>
                                    {shippingMethod === 'pickup' && (
                                        <div style={{ marginTop: 12 }}>
                                            <label htmlFor="pickupDate" style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Preferred Pick-up Date</label>
                                            <input
                                                id="pickupDate"
                                                type="date"
                                                min={minPickupDate}
                                                max={maxPickupDate}
                                                value={pickupDate}
                                                onChange={e => setPickupDate(e.target.value)}
                                                style={{ padding: '8px 10px', border: '1px solid #ccc', borderRadius: 6 }}
                                            />
                                            <div style={{ color: '#666', fontSize: 12, marginTop: 6 }}>
                                                Select a date within the next 14 days.
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Dynamic delivery types from DB */}
                                {deliveryRates.map(rate => (
                                    <div
                                        key={rate.RateID}
                                        className={`payment-method ${String(shippingMethod) === String(rate.RateID) ? 'selected' : ''}`}
                                        onClick={() => setShippingMethod(String(rate.RateID))}
                                    >
                                        <div className="payment-method-header">
                                            <div className="payment-method-radio"></div>
                                            <span className="payment-method-name">{rate.ServiceType}</span>
                                        </div>
                                        <div className="payment-method-description">
                                            {`Delivery charge: ${formatPrice(Number(rate.Price || 0))}`}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Additional Information Section */}
                    <div className="checkout-section">
                        <div className="section-header">
                            <div className="section-number">3</div>
                            <InfoIcon />
                            <span>Additional Information</span>
                        </div>
                        <div className="section-content">
                            <div className="form-row single">
                                <div className="form-group">
                                    <label htmlFor="orderComments">Order Comments</label>
                                    <textarea
                                        id="orderComments"
                                        rows="4"
                                        placeholder="Notes about your order, e.g. special notes for delivery."
                                        disabled={loading}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Removed Payment Method Section as requested */}
                </div>

                {/* Order Summary Sidebar */}
                <div className="order-summary">
                    <div className="order-summary-header">
                        <h3>
                            <span className="summary-icon">
                                <CartIcon />
                            </span>
                            ORDER SUMMARY
                        </h3>
                    </div>
                    <div className="order-summary-content">
                        {/* Cart Items */}
                        <div className="cart-items">
                            {items.map((item) => {
                                // Handle product images - support both single image and images array
                                const getImageUrl = () => {
                                    const product = item.product;
                                    if (!product) return '/logo192.png';
                                    
                                    // First try to get from images array (from API)
                                    if (product.images && product.images.length > 0) {
                                        const imageUrl = product.images[0];
                                        if (imageUrl.startsWith('/')) {
                                            return `http://localhost:5000${imageUrl}`;
                                        }
                                        return imageUrl;
                                    }
                                    
                                    // Fallback to single image field
                                    if (product.image) {
                                        if (product.image.startsWith('/')) {
                                            return `http://localhost:5000${product.image}`;
                                        }
                                        return product.image;
                                    }
                                    
                                    // Final fallback
                                    return '/logo192.png';
                                };

                                const imageUrl = getImageUrl();
                                
                                return (
                                    <div key={item.id} className="cart-item">
                                        <img 
                                            src={imageUrl}
                                            alt={item.product ? item.product.name : 'Product'}
                                            className="cart-item-image"
                                            onError={(e) => {
                                                e.target.src = '/logo192.png';
                                                e.target.onerror = null; // Prevent infinite loop
                                            }}
                                        />
                                        <div className="cart-item-details">
                                            <div className="cart-item-name">{item.product ? item.product.name : ''}</div>
                                            {/* Variant details */}
                                            <div className="cart-item-variant">
                                                {item.product && (item.product.useOriginalProduct || !item.product.selectedVariation) ? (
                                                    <span className="variant-pill">Standard</span>
                                                ) : item.product && item.product.selectedVariation ? (
                                                    <span className="variant-pill">
                                                        Variant: {item.product.selectedVariation.name}
                                                        {item.product.selectedVariation.color ? ` · ${item.product.selectedVariation.color}` : ''}
                                                    </span>
                                                ) : null}
                                            </div>
                                            <div className="cart-item-quantity">Qty: {item.quantity}</div>
                                            {item.product && item.product.hasDiscount && item.product.discountInfo && (
                                                <div className="cart-item-discount">
                                                    <span className="discount-badge-small">
                                                        {item.product.discountInfo.discountType === 'percentage' 
                                                            ? `-${item.product.discountInfo.discountValue}%` 
                                                            : `-${formatPrice(item.product.discountInfo.discountAmount)}`
                                                        }
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="cart-item-price">
                                            {formatPrice(item.price * item.quantity)}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Order Totals */}
                        <div className="order-totals">
                            <div className="total-row">
                                <span>Cart Subtotal:</span>
                                <span>{formatPrice(getSubtotal())}</span>
                            </div>
                            <div className="total-row">
                                <span>Shipping:</span>
                                <span>{formatPrice(shippingCost)}</span>
                            </div>
                            <div className="total-row final">
                                <span>Order Total Excl. Tax:</span>
                                <span>{formatPrice(getSubtotal() + getTax(getSubtotal()) + shippingCost)}</span>
                            </div>
                            <div className="total-row final">
                                <span>Order Total Incl. Tax:</span>
                                <span>{formatPrice(getSubtotal() + getTax(getSubtotal()) + shippingCost)}</span>
                            </div>
                        </div>
                        {/* Removed Payment Checkout section */}
                        <button 
                            className="place-order-btn" 
                            style={{width: '100%', marginTop: 16}}
                            onClick={() => {
                                // Preserve selection for payment page
                                setShowTermsModal(true);
                            }}
                        >
                            Pay Now
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CheckoutPage;
