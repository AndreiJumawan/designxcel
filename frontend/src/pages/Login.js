import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { usePermissions } from '../hooks/usePermissions';
import PasswordStrengthIndicator from '../components/auth/PasswordStrengthIndicator';
import Captcha from '../components/auth/Captcha';
import { validatePassword } from '../utils/passwordValidation';
import '../styles/pages.css';
import apiClient from '../services/apiClient';

const Login = () => {
    const [isLogin, setIsLogin] = useState(true);
    const [formData, setFormData] = useState({
        email: '',
        password: '',
        confirmPassword: '',
        firstName: '',
        lastName: '',
        phone: ''
    });
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [isAccountInactive, setIsAccountInactive] = useState(false);
    const [passwordValidation, setPasswordValidation] = useState(null);
    
    // --- OTP registration states ---
    const [registerStep, setRegisterStep] = useState(1); // 1=email, 2=otp, 3=full
    const [otp, setOtp] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [otpVerified, setOtpVerified] = useState(false);
    const [otpLoading, setOtpLoading] = useState(false);
    const [otpError, setOtpError] = useState('');
    // ---
    
    // --- Captcha states ---
    const [captchaVerified, setCaptchaVerified] = useState(false);
    // ---
    
    const { login, register } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    // Public terms for signup
    const [publicTerms, setPublicTerms] = useState(null);

    // Get the intended destination from location state
    const from = location.state?.from?.pathname || '/';

    useEffect(() => {
        let mounted = true;
        (async () => {
            try {
                const terms = await apiClient.get('/api/terms');
                if (mounted) setPublicTerms(terms);
            } catch (e) {
                // silent
            }
        })();
        return () => { mounted = false; };
    }, []);

    const handleChange = (e) => {
        const { name } = e.target;
        let { value } = e.target;

        // Input restrictions
        if (name === 'firstName' || name === 'lastName') {
            // Allow letters only
            value = value.replace(/[^A-Za-z]/g, '');
        }
        if (name === 'phone') {
            // Digits only and limit to 11 characters
            value = value.replace(/\D/g, '').slice(0, 11);
        }

        setFormData({
            ...formData,
            [name]: value
        });
        
        // Validate password in real-time when password field changes
        if (name === 'password' && !isLogin) {
            if (value.length > 0) {
                const validation = validatePassword(value);
                setPasswordValidation(validation);
            } else {
                setPasswordValidation(null);
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setIsAccountInactive(false);

        try {
            if (isLogin) {
                const result = await login(formData.email, formData.password);
                if (result.success) {
                    // Determine redirect destination based on role and intended destination
                    let redirectTo = from;

                    // If user was trying to access admin area, check permissions
                    if (from.startsWith('/admin')) {
                        if (result.user.role === 'Admin' || result.user.role === 'Employee') {
                            redirectTo = from;
                        } else {
                            redirectTo = '/'; // Redirect customers away from admin
                        }
                    } else if (from === '/') {
                        // Default redirect based on role
                        if (result.user.role === 'Admin' || result.user.role === 'Employee') {
                            redirectTo = '/admin';
                        } else {
                            redirectTo = '/';
                        }
                    }

                    navigate(redirectTo, { replace: true });
                } else {
                    setError(result.error);
                    setIsAccountInactive(result.isAccountInactive || false);
                }
            } else {
                // Validate password before registration
                if (!passwordValidation || !passwordValidation.isValid) {
                    setError('Please fix password requirements before proceeding');
                    setLoading(false);
                    return;
                }

                // Check if passwords match
                if (formData.password !== formData.confirmPassword) {
                    setError('Passwords do not match');
                    setLoading(false);
                    return;
                }

                // Check if terms are accepted
                if (!acceptedTerms) {
                    setError('You must accept the terms and conditions to continue');
                    setLoading(false);
                    return;
                }

                // Basic field validation
                const nameRegex = /^[A-Za-z]+$/;
                const phoneRegex = /^\d{11}$/;
                if (!nameRegex.test(formData.firstName)) {
                    setError('First name must contain letters only');
                    setLoading(false);
                    return;
                }
                if (!nameRegex.test(formData.lastName)) {
                    setError('Last name must contain letters only');
                    setLoading(false);
                    return;
                }
                if (!phoneRegex.test(formData.phone)) {
                    setError('Phone number must be exactly 11 digits');
                    setLoading(false);
                    return;
                }

                // Compose fullName and map phone to phoneNumber for backend
                const registrationData = {
                    fullName: (formData.firstName + ' ' + formData.lastName).trim(),
                    email: formData.email,
                    phoneNumber: formData.phone,
                    password: formData.password
                };
                const result = await register(registrationData);
                if (result.success) {
                    // New users are customers by default, redirect to home
                    navigate('/', { replace: true });
                } else {
                    setError(result.error);
                }
            }
        } catch (err) {
            setError(err.message || 'An error occurred');
        } finally {
            setLoading(false);
        }
    };

    // --- Captcha handlers ---
    const handleCaptchaVerified = () => {
        setCaptchaVerified(true);
    };

    const handleCaptchaReset = () => {
        setCaptchaVerified(false);
    };
    // ---

    // --- OTP handlers ---
    const handleSendOtp = async (e) => {
        e.preventDefault();
        
        // Check if captcha is verified
        if (!captchaVerified) {
            setOtpError('Please complete the security verification first');
            return;
        }
        
        setOtpLoading(true);
        setOtpError('');
        try {
            const res = await fetch('/api/auth/send-otp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: formData.email })
            });
            const data = await res.json();
            if (data.success) {
                setOtpSent(true);
                setRegisterStep(2);
                setPasswordValidation(null); // Reset password validation when moving to next step
            } else {
                setOtpError(data.message || 'Failed to send OTP');
            }
        } catch (err) {
            setOtpError('Failed to send OTP');
        } finally {
            setOtpLoading(false);
        }
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        setOtpLoading(true);
        setOtpError('');
        try {
            const res = await fetch('/api/auth/verify-otp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: formData.email, otp })
            });
            const data = await res.json();
            if (data.success) {
                setOtpVerified(true);
                setRegisterStep(3);
                setPasswordValidation(null); // Reset password validation when moving to next step
            } else {
                setOtpError(data.message || 'Invalid OTP');
            }
        } catch (err) {
            setOtpError('Failed to verify OTP');
        } finally {
            setOtpLoading(false);
        }
    };
    // ---

    return (
        <div className="auth-page-modern">
            {/* Hero Section */}
            <div className="auth-hero">
                <div className="container">
                    <div className="auth-hero-content">
                        <div className="auth-brand">
                            <div className="brand-icon">
                                <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                                    <path d="M3 21h18" stroke="#F0B21B" strokeWidth="2"/>
                                    <path d="M5 21V7l8-4v18" stroke="#F0B21B" strokeWidth="2"/>
                                    <path d="M19 21V11l-6-4" stroke="#F0B21B" strokeWidth="2"/>
                                    <path d="M9 9v.01" stroke="#F0B21B" strokeWidth="2"/>
                                    <path d="M9 12v.01" stroke="#F0B21B" strokeWidth="2"/>
                                    <path d="M9 15v.01" stroke="#F0B21B" strokeWidth="2"/>
                                </svg>
                            </div>
                            <h1>DesignXcel</h1>
                            <p>Premium Office Furniture Solutions</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="auth-main">
                <div className="container">
                    <div className="auth-layout">
                        {/* Left Side - Form */}
                        <div className="auth-form-container">
                            <div className="auth-card">
                                <div className="auth-header-modern">
                                    <div className="auth-icon">
                                        <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
                                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" stroke="#808080" strokeWidth="2"/>
                                            <circle cx="12" cy="7" r="4" stroke="#808080" strokeWidth="2"/>
                                        </svg>
                                    </div>
                                    <h2>{isLogin ? 'Welcome Back' : 'Create Account'}</h2>
                                    <p className="auth-subtitle">
                                        {isLogin
                                            ? 'Sign in to access your account and continue shopping'
                                            : 'Join us for a personalized shopping experience'
                                        }
                                    </p>
                                    <div className="header-underline"></div>
                                </div>

                                <form onSubmit={handleSubmit} className="auth-form-modern">
                                    {error && (
                                        <div className={`error-message-modern ${isAccountInactive ? 'account-inactive' : ''}`}>
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                                {isAccountInactive ? (
                                                    // Warning icon for inactive account
                                                    <>
                                                        <circle cx="12" cy="12" r="10" stroke="#f39c12" strokeWidth="2"/>
                                                        <path d="M12 8v4M12 16h.01" stroke="#f39c12" strokeWidth="2"/>
                                                    </>
                                                ) : (
                                                    // Error icon for other errors
                                                    <>
                                                        <circle cx="12" cy="12" r="10" stroke="#e74c3c" strokeWidth="2"/>
                                                        <path d="M15 9l-6 6M9 9l6 6" stroke="#e74c3c" strokeWidth="2"/>
                                                    </>
                                                )}
                                            </svg>
                                            <span>{error}</span>
                                            {isAccountInactive && (
                                                <div className="inactive-account-help">
                                                    <p>Need help? Contact our customer support team for assistance with your account.</p>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Registration multi-step logic */}
                                    {!isLogin && (
                                        <>
                                            {/* Step 1: Email input and send OTP */}
                                            {registerStep === 1 && (
                                                <div className="form-group-modern">
                                                    <label>Email Address</label>
                                                    <div className="input-wrapper">
                                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                                            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0 1.1.9-2 2-2z" stroke="#808080" strokeWidth="1.5"/>
                                                            <polyline points="22,6 12,13 2,6" stroke="#808080" strokeWidth="1.5"/>
                                                        </svg>
                                                        <input
                                                            type="email"
                                                            name="email"
                                                            placeholder="Enter your email address"
                                                            value={formData.email}
                                                            onChange={handleChange}
                                                            required
                                                            disabled={otpSent}
                                                        />
                                                    </div>
                                                    
                                                    {/* Security Verification Message */}
                                                    <div className="security-notice" style={{ 
                                                        background: '#f8f9fa', 
                                                        border: '1px solid #e9ecef', 
                                                        borderRadius: '8px', 
                                                        padding: '12px', 
                                                        margin: '12px 0',
                                                        fontSize: '0.9rem',
                                                        color: '#6c757d',
                                                        textAlign: 'center'
                                                    }}>
                                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" style={{ marginRight: '8px', verticalAlign: 'middle' }}>
                                                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke="#6c757d" strokeWidth="2"/>
                                                        </svg>
                                                        Complete the security verification below to send OTP
                                                    </div>
                                                    
                                                    {/* Captcha Component */}
                                                    <Captcha 
                                                        onCaptchaVerified={handleCaptchaVerified}
                                                        isVerified={captchaVerified}
                                                        onReset={handleCaptchaReset}
                                                    />
                                                    
                                                    <button
                                                        type="button"
                                                        className="auth-submit-btn-modern"
                                                        onClick={handleSendOtp}
                                                        disabled={otpLoading || !formData.email || !captchaVerified}
                                                        style={{ marginTop: 12 }}
                                                    >
                                                        {otpLoading ? 'Sending OTP...' : 
                                                         !captchaVerified ? 'Complete Security Verification' : 'Send OTP'}
                                                    </button>
                                                    {otpError && <div className="error-message-modern"><span>{otpError}</span></div>}
                                                </div>
                                            )}
                                            {/* Step 2: OTP input and verify */}
                                            {registerStep === 2 && (
                                                <div className="form-group-modern">
                                                    <label>Enter OTP sent to your email</label>
                                                    <div className="input-wrapper">
                                                        <input
                                                            type="text"
                                                            name="otp"
                                                            placeholder="Enter OTP"
                                                            value={otp}
                                                            onChange={e => setOtp(e.target.value)}
                                                            required
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        className="auth-submit-btn-modern"
                                                        onClick={handleVerifyOtp}
                                                        disabled={otpLoading || !otp}
                                                        style={{ marginTop: 12 }}
                                                    >
                                                        {otpLoading ? 'Verifying...' : 'Verify OTP'}
                                                    </button>
                                                    {otpError && <div className="error-message-modern"><span>{otpError}</span></div>}
                                                </div>
                                            )}
                                            {/* Step 3: Show rest of registration fields */}
                                            {registerStep === 3 && (
                                                <>
                                                    <div className="form-row-modern">
                                                        <div className="form-group-modern">
                                                            <label>First Name</label>
                                                            <div className="input-wrapper">
                                                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                                                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" stroke="#808080" strokeWidth="1.5"/>
                                                                    <circle cx="12" cy="7" r="4" stroke="#808080" strokeWidth="1.5"/>
                                                        </svg>
                                                        <input
                                                            type="text"
                                                            name="firstName"
                                                            placeholder="Enter your first name"
                                                            value={formData.firstName}
                                                            onChange={handleChange}
                                                            required
                                                        />
                                                    </div>
                                                </div>
                                                <div className="form-group-modern">
                                                    <label>Last Name</label>
                                                    <div className="input-wrapper">
                                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" stroke="#808080" strokeWidth="1.5"/>
                                                            <circle cx="12" cy="7" r="4" stroke="#808080" strokeWidth="1.5"/>
                                                        </svg>
                                                        <input
                                                            type="text"
                                                            name="lastName"
                                                            placeholder="Enter your last name"
                                                            value={formData.lastName}
                                                            onChange={handleChange}
                                                            required
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="form-group-modern">
                                                <label>Phone Number</label>
                                                <div className="input-wrapper">
                                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" stroke="#808080" strokeWidth="1.5"/>
                                                    </svg>
                                                    <input
                                                        type="tel"
                                                        name="phone"
                                                        placeholder="Enter your phone number"
                                                        value={formData.phone}
                                                        onChange={handleChange}
                                                    />
                                                </div>
                                            </div>
                                                    <div className="form-group-modern">
                                                        <label>Password</label>
                                                        <div className="input-wrapper">
                                                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                                                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" stroke="#808080" strokeWidth="1.5"/>
                                                                <circle cx="12" cy="16" r="1" fill="#808080"/>
                                                                <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="#808080" strokeWidth="1.5"/>
                                                            </svg>
                                                            <input
                                                                type="password"
                                                                name="password"
                                                                placeholder="Enter your password"
                                                                value={formData.password}
                                                                onChange={handleChange}
                                                                required
                                                            />
                                                        </div>
                                                        {/* Password Strength Indicator */}
                                                        {passwordValidation && (
                                                            <PasswordStrengthIndicator 
                                                                password={formData.password}
                                                                showRequirements={true}
                                                            />
                                                        )}
                                                    </div>
                                                    
                                                    {/* Password Confirmation */}
                                                    <div className="form-group-modern">
                                                        <label>Confirm Password</label>
                                                        <div className="input-wrapper">
                                                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                                                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" stroke="#808080" strokeWidth="1.5"/>
                                                                <circle cx="12" cy="16" r="1" fill="#808080"/>
                                                                <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="#808080" strokeWidth="1.5"/>
                                                            </svg>
                                                            <input
                                                                type="password"
                                                                name="confirmPassword"
                                                                placeholder="Confirm your password"
                                                                value={formData.confirmPassword || ''}
                                                                onChange={handleChange}
                                                                required
                                                            />
                                                        </div>
                                                        {/* Password Match Indicator */}
                                                        {formData.password && formData.confirmPassword && (
                                                            <div className={`password-match-indicator ${formData.password === formData.confirmPassword ? 'match' : 'no-match'}`}>
                                                                <span className="match-icon">
                                                                    {formData.password === formData.confirmPassword ? '✓' : '✗'}
                                                                </span>
                                                                <span className="match-text">
                                                                    {formData.password === formData.confirmPassword ? 'Passwords match' : 'Passwords do not match'}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                    
                                                    {/* Terms and Conditions */}
                                                    <div className="form-group-modern terms-checkbox-group">
                                                        <div className="terms-summary">
                                                            <h4>{publicTerms?.signupTerms?.title || 'Terms & Conditions'}</h4>
                                                            <ul>
                                                                {publicTerms?.signupTerms?.content ? (
                                                                    publicTerms.signupTerms.content.split('\n').map((line, idx) => (
                                                                        line.trim().startsWith('•') ? <li key={idx}>{line.replace(/^•\s*/, '')}</li> : null
                                                                    ))
                                                                ) : (
                                                                    <>
                                                                        <li>Our Terms of Service and Privacy Policy</li>
                                                                        <li>Receive communications about your account and orders</li>
                                                                        <li>Provide accurate and complete information</li>
                                                                        <li>Maintain the security of your account credentials</li>
                                                                    </>
                                                                )}
                                                            </ul>
                                                        </div>
                                                        <div className="terms-checkbox-wrapper">
                                                            <input
                                                                type="checkbox"
                                                                id="acceptTerms"
                                                                checked={acceptedTerms}
                                                                onChange={(e) => setAcceptedTerms(e.target.checked)}
                                                                required
                                                            />
                                                            <label htmlFor="acceptTerms" className="terms-checkbox-label">
                                                                {publicTerms?.signupTerms?.checkboxText || 'I agree to the Terms and Conditions'}
                                                            </label>
                                                        </div>
                                                        {!acceptedTerms && (
                                                            <div className="terms-error">
                                                                You must accept the terms and conditions to continue
                                                            </div>
                                                        )}
                                                    </div>
                                                    
                                                    {/* Form Completion Status */}
                                                    {!isLogin && registerStep === 3 && (
                                                        <div className="form-completion-status">
                                                            <div className="completion-indicator">
                                                                <div className="completion-item">
                                                                    <span className={`completion-icon ${formData.firstName && formData.lastName ? 'complete' : 'incomplete'}`}>
                                                                        {formData.firstName && formData.lastName ? '✓' : '○'}
                                                                    </span>
                                                                    <span className="completion-text">Personal Information</span>
                                                                </div>
                                                                <div className="completion-item">
                                                                    <span className={`completion-icon ${passwordValidation && passwordValidation.isValid ? 'complete' : 'incomplete'}`}>
                                                                        {passwordValidation && passwordValidation.isValid ? '✓' : '○'}
                                                                    </span>
                                                                    <span className="completion-text">Password Requirements</span>
                                                                </div>
                                                                <div className="completion-item">
                                                                    <span className={`completion-icon ${formData.password === formData.confirmPassword ? 'complete' : 'incomplete'}`}>
                                                                        {formData.password === formData.confirmPassword ? '✓' : '○'}
                                                                    </span>
                                                                    <span className="completion-text">Password Confirmation</span>
                                                                </div>
                                                                <div className="completion-item">
                                                                    <span className={`completion-icon ${acceptedTerms ? 'complete' : 'incomplete'}`}>
                                                                        {acceptedTerms ? '✓' : '○'}
                                                                    </span>
                                                                    <span className="completion-text">Terms & Conditions</span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                        </>
                                    )}

                                    {/* Login fields (unchanged) */}
                                    {isLogin && (
                                        <>
                                    <div className="form-group-modern">
                                        <label>Email Address</label>
                                        <div className="input-wrapper">
                                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" stroke="#808080" strokeWidth="1.5"/>
                                                <polyline points="22,6 12,13 2,6" stroke="#808080" strokeWidth="1.5"/>
                                            </svg>
                                            <input
                                                type="email"
                                                name="email"
                                                placeholder="Enter your email address"
                                                value={formData.email}
                                                onChange={handleChange}
                                                required
                                            />
                                        </div>
                                    </div>
                                    <div className="form-group-modern">
                                        <label>Password</label>
                                        <div className="input-wrapper">
                                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                                                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" stroke="#808080" strokeWidth="1.5"/>
                                                <circle cx="12" cy="16" r="1" fill="#808080"/>
                                                <path d="M7 11V7a5 5 0 0 1 10 0v4" stroke="#808080" strokeWidth="1.5"/>
                                            </svg>
                                            <input
                                                type="password"
                                                name="password"
                                                placeholder="Enter your password"
                                                value={formData.password}
                                                onChange={handleChange}
                                                required
                                            />
                                        </div>
                                    </div>
                                        </>
                                    )}

                                    {isLogin && (
                                        <div className="form-options-modern">
                                            <Link to="/forgot-password" className="forgot-link-modern">
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                                                    <circle cx="12" cy="12" r="10" stroke="#F0B21B" strokeWidth="1.5"/>
                                                    <path d="M12 6v6l4 2" stroke="#F0B21B" strokeWidth="1.5"/>
                                                </svg>
                                                Forgot Password?
                                            </Link>
                                        </div>
                                    )}

                                    <button type="submit" className="auth-submit-btn-modern" disabled={loading || (!isLogin && registerStep !== 3) || (!isLogin && !acceptedTerms)}>
                                        <div className="btn-content">
                                            {loading ? (
                                                <>
                                                    <div className="loading-spinner"></div>
                                                    <span>Please wait...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span>
                                                        {isLogin ? 'Sign In' : (
                                                            !acceptedTerms ? 'Accept Terms to Continue' : 'Create Account'
                                                        )}
                                                    </span>
                                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                                        <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                                    </svg>
                                                </>
                                            )}
                                        </div>
                                    </button>
                                </form>

                                {!isLogin && (
                                    <div className="terms-notice-modern">
                                        <div className="terms-icon">
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                                                <path d="M9 12l2 2 4-4" stroke="#F0B21B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                                <circle cx="12" cy="12" r="9" stroke="#F0B21B" strokeWidth="1.5"/>
                                            </svg>
                                        </div>
                                        <p>
                                            By creating an account, you agree to our{' '}
                                            <Link to="/terms">Terms of Service</Link> and{' '}
                                            <Link to="/privacy">Privacy Policy</Link>
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Right Side - Switch */}
                        <div className="auth-switch-container">
                            <div className="auth-switch-card">
                                <div className="switch-icon">
                                    <svg width="64" height="64" viewBox="0 0 24 24" fill="none">
                                        {isLogin ? (
                                            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0M22 11l-3-3m0 0l-3 3m3-3h-6" stroke="#F0B21B" strokeWidth="2"/>
                                        ) : (
                                            <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" stroke="#F0B21B" strokeWidth="2"/>
                                        )}
                                    </svg>
                                </div>
                                <h3>{isLogin ? 'New to DesignXcel?' : 'Already have an account?'}</h3>
                                <p>
                                    {isLogin
                                        ? 'Join thousands of satisfied customers who trust us for their office furniture needs. Create an account to unlock exclusive benefits and personalized recommendations.'
                                        : 'Welcome back! Sign in to access your saved items, order history, and continue your seamless shopping experience with us.'
                                    }
                                </p>
                                <div className="switch-features">
                                    <div className="feature-item">
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                            <path d="M9 12l2 2 4-4" stroke="#F0B21B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                            <circle cx="12" cy="12" r="9" stroke="#F0B21B" strokeWidth="1.5"/>
                                        </svg>
                                        <span>{isLogin ? 'Personalized recommendations' : 'Quick checkout process'}</span>
                                    </div>
                                    <div className="feature-item">
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                            <path d="M9 12l2 2 4-4" stroke="#F0B21B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                            <circle cx="12" cy="12" r="9" stroke="#F0B21B" strokeWidth="1.5"/>
                                        </svg>
                                        <span>{isLogin ? 'Exclusive member discounts' : 'Order tracking & history'}</span>
                                    </div>
                                    <div className="feature-item">
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                            <path d="M9 12l2 2 4-4" stroke="#F0B21B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                            <circle cx="12" cy="12" r="9" stroke="#F0B21B" strokeWidth="1.5"/>
                                        </svg>
                                        <span>{isLogin ? 'Priority customer support' : 'Saved favorites & wishlist'}</span>
                                    </div>
                                </div>
                                <button
                                    className="switch-btn-modern"
                                                                    onClick={() => {
                                    setIsLogin(!isLogin);
                                    setError('');
                                    setPasswordValidation(null);
                                    setFormData({
                                        email: '',
                                        password: '',
                                        confirmPassword: '',
                                        firstName: '',
                                        lastName: '',
                                        phone: ''
                                    });
                                    setAcceptedTerms(false);
                                    setCaptchaVerified(false);
                                    setRegisterStep(1);
                                    setOtpSent(false);
                                    setOtpVerified(false);
                                    setOtp('');
                                    setOtpError('');
                                }}
                                >
                                    <span>{isLogin ? 'Create Account' : 'Sign In'}</span>
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                                        <path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;