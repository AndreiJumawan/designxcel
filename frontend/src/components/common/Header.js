import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCurrency } from '../../contexts/CurrencyContext';
import { useSearch } from '../../hooks/useSearch';

const Header = () => {
  const { currentCurrency, setCurrency } = useCurrency();
  const navigate = useNavigate();
  const { searchProducts, searchResults, isSearching, clearSearch } = useSearch();
  const [showCurrencyDropdown, setShowCurrencyDropdown] = useState(false);
  const [offerBarData, setOfferBarData] = useState(null);
  const [showOfferBar, setShowOfferBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [bannerColors, setBannerColors] = useState({
    contactBgColor: '#f8f9fa',
    contactTextColor: '#6c757d',
    mainBgColor: '#ffffff',
    mainTextColor: '#333333',
    navBgColor: '#343a40',
    navTextColor: '#ffffff',
    navHoverColor: '#007bff',
    searchBorderColor: '#ffc107',
    searchBtnColor: '#ffc107'
  });
  const dropdownRef = useRef(null);
  const contactRowRef = useRef(null);
  const mainRowRef = useRef(null);
  const searchRef = useRef(null);
  const [isScrolled, setIsScrolled] = useState(false);

  const currencies = [
    { code: 'PHP', symbol: '₱' },
    { code: 'USD', symbol: '$' }
  ];

  // Fetch offer bar data from backend
  const fetchOfferBarData = async () => {
    try {
      const response = await fetch('/api/header-offer-bar');
      const data = await response.json();
      
      if (data.isActive) {
        setOfferBarData(data);
        setShowOfferBar(true);
      } else {
        setShowOfferBar(false);
      }
    } catch (error) {
      console.error('Error fetching offer bar data:', error);
      setShowOfferBar(false);
    }
  };

  // Fetch banner color settings from backend
  const fetchBannerColors = async () => {
    try {
      const response = await fetch('/api/header-banner');
      const data = await response.json();
      
      if (data) {
        setBannerColors({
          contactBgColor: data.contactBgColor || '#f8f9fa',
          contactTextColor: data.contactTextColor || '#6c757d',
          mainBgColor: data.mainBgColor || '#ffffff',
          mainTextColor: data.mainTextColor || '#333333',
          navBgColor: data.navBgColor || '#343a40',
          navTextColor: data.navTextColor || '#ffffff',
          navHoverColor: data.navHoverColor || '#007bff',
          searchBorderColor: data.searchBorderColor || '#ffc107',
          searchBtnColor: data.searchBtnColor || '#ffc107'
        });
      }
    } catch (error) {
      console.error('Error fetching banner colors:', error);
    }
  };

  // Fetch offer bar data on component mount
  useEffect(() => {
    fetchOfferBarData();
    fetchBannerColors();
    
    // Refresh offer bar data every 5 minutes
    const interval = setInterval(fetchOfferBarData, 5 * 60 * 1000);
    
    return () => clearInterval(interval);
  }, []);

  // Handle sticky offsets and hide contact row on scroll
  useEffect(() => {
    const updateMainHeightVar = () => {
      const height = mainRowRef.current ? mainRowRef.current.offsetHeight : 70;
      document.documentElement.style.setProperty('--header-main-height', height + 'px');
    };
    updateMainHeightVar();
    window.addEventListener('resize', updateMainHeightVar);

    const onScroll = () => {
      const scrolled = window.scrollY > 10;
      setIsScrolled(scrolled);
      if (contactRowRef.current) {
        if (scrolled) contactRowRef.current.classList.add('is-hidden');
        else contactRowRef.current.classList.remove('is-hidden');
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('resize', updateMainHeightVar);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const handleCurrencyChange = (currencyCode) => {
    setCurrency(currencyCode);
    setShowCurrencyDropdown(false);
  };

  const toggleCurrencyDropdown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setShowCurrencyDropdown(!showCurrencyDropdown);
  };

  // Search functionality
  const handleSearchSubmit = async (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      await searchProducts(searchQuery.trim());
      setShowSearchResults(true);
    }
  };

  const handleSearchInputChange = (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    if (query.trim()) {
      setShowSearchResults(true);
    } else {
      setShowSearchResults(false);
      clearSearch();
    }
  };

  const handleSearchResultClick = (product) => {
    setShowSearchResults(false);
    setSearchQuery('');
    clearSearch();
    navigate(`/products/${product.id}`);
  };

  const handleSearchBlur = () => {
    // Delay hiding results to allow clicking on them
    setTimeout(() => {
      setShowSearchResults(false);
    }, 200);
  };

  const handleSearchFocus = () => {
    if (searchQuery.trim() && searchResults.length > 0) {
      setShowSearchResults(true);
    }
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowCurrencyDropdown(false);
      }
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowSearchResults(false);
      }
    };

    if (showCurrencyDropdown || showSearchResults) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showCurrencyDropdown, showSearchResults]);

  return (
    <>
      <style>
        {`
          .header-nav-link:hover {
            color: ${bannerColors.navHoverColor} !important;
            transition: color 0.3s ease;
          }
        `}
      </style>
      <header className="header-main">
      {/* Special Offer Bar - Dynamic from backend */}
      {showOfferBar && offerBarData && (
        <div 
          className="header-offer-bar"
          style={{
            backgroundColor: offerBarData.backgroundColor,
            color: offerBarData.textColor
          }}
        >
          <span className="offer-text">
            <b>⚡  {offerBarData.offerText}</b>
          </span>
          <button 
            className="offer-shop-btn"
            style={{
              background: 'white',
              color: offerBarData.backgroundColor,
              border: `1px solid white`,
              padding: '0.25rem 0.75rem',
              borderRadius: '4px',
              fontSize: '0.8rem',
              fontWeight: '600',
              cursor: 'pointer',
              marginLeft: '1rem',
              transition: 'all 0.3s ease'
            }}
          >
            {offerBarData.buttonText}
          </button>
        </div>
      )}
      {/* Contact/Email/Address Row */}
      <div 
        ref={contactRowRef}
        className="header-contact-row"
        style={{
          backgroundColor: bannerColors.contactBgColor,
          color: bannerColors.contactTextColor
        }}
      >
        <div className="header-contact-left">
          <span className="header-contact-item"><span className="header-icon">✉️</span> designexcellence1@gmail.com</span>
          <span className="header-contact-item"><span className="header-icon">📞</span> (02) 413-6682</span>
          <span className="header-contact-item"><span className="header-icon">📍</span> #1 Binakla Street Cor Biak na Bato Brgy, Manresa, Quezon City</span>
        </div>
        <div className="header-contact-right">
          <div className="currency-dropdown" ref={dropdownRef}>
            <button 
              className="currency-dropdown-btn" 
              onClick={toggleCurrencyDropdown}
              type="button"
            >
              {currentCurrency} ▼
            </button>
            {showCurrencyDropdown && (
              <div className="currency-dropdown-menu">
                {currencies.map((currency) => (
                  <button
                    key={currency.code}
                    className={`currency-option ${currentCurrency === currency.code ? 'active' : ''}`}
                    onClick={() => handleCurrencyChange(currency.code)}
                    type="button"
                  >
                    {currency.symbol} {currency.code}
                  </button>
                ))}
              </div>
            )}
          </div>
          <span className="header-contact-item">English ▼</span>
        </div>
      </div>
      {/* Main Logo/Search/User/Cart/Mail Row */}
      <div 
        ref={mainRowRef}
        className="header-main-row"
        style={{
          backgroundColor: bannerColors.mainBgColor,
          color: bannerColors.mainTextColor
        }}
      >
        <div className="header-main-left" ref={searchRef}>
          <form className="header-search-form" onSubmit={handleSearchSubmit}>
            <div className="header-search-container">
              <input 
                type="text" 
                placeholder="Search products..." 
                className="header-search-input" 
                value={searchQuery}
                onChange={handleSearchInputChange}
                onFocus={handleSearchFocus}
                onBlur={handleSearchBlur}
                style={{ borderColor: bannerColors.searchBorderColor }}
              />
              <button 
                type="submit" 
                className="header-search-btn" 
                aria-label="Search"
                style={{ backgroundColor: bannerColors.searchBtnColor }}
                disabled={isSearching}
              >
                {isSearching ? (
                  <div className="search-spinner"></div>
                ) : (
                  <svg className="header-icon-svg" width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="9" cy="9" r="7" stroke="currentColor" stroke-width="2"/>
                    <line x1="14.4142" y1="14" x2="19" y2="18.5858" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
                  </svg>
                )}
              </button>
            </div>
            
            {/* Search Results Dropdown */}
            {showSearchResults && searchResults.length > 0 && (
              <div className="header-search-results">
                <div className="search-results-header">
                  <span>Search Results ({searchResults.length})</span>
                  <button 
                    type="button" 
                    className="close-search-btn"
                    onClick={() => setShowSearchResults(false)}
                  >
                    ×
                  </button>
                </div>
                <div className="search-results-list">
                  {searchResults.map((product) => (
                    <div 
                      key={product.id}
                      className="search-result-item"
                      onClick={() => handleSearchResultClick(product)}
                    >
                      <div className="search-result-image">
                        <img 
                          src={product.images?.[0] || '/logo192.png'} 
                          alt={product.name}
                          onError={(e) => {
                            e.target.src = '/logo192.png';
                          }}
                        />
                      </div>
                      <div className="search-result-info">
                        <div className="search-result-name">{product.name}</div>
                        <div className="search-result-category">{product.categoryName}</div>
                        <div className="search-result-price">
                          {product.hasDiscount && product.discountInfo ? (
                            <>
                              <span className="original-price">₱{product.price.toLocaleString()}</span>
                              <span className="discount-price">₱{product.discountInfo.discountedPrice.toLocaleString()}</span>
                            </>
                          ) : (
                            <span className="price">₱{product.price.toLocaleString()}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="search-results-footer">
                  <button 
                    type="button" 
                    className="view-all-results-btn"
                    onClick={() => {
                      navigate(`/products?search=${encodeURIComponent(searchQuery)}`);
                      setShowSearchResults(false);
                      setSearchQuery('');
                      clearSearch();
                    }}
                  >
                    View All Results
                  </button>
                </div>
              </div>
            )}
            
            {/* No Results Message */}
            {showSearchResults && searchQuery.trim() && searchResults.length === 0 && !isSearching && (
              <div className="header-search-results no-results">
                <div className="search-results-header">
                  <span>No Results Found</span>
                  <button 
                    type="button" 
                    className="close-search-btn"
                    onClick={() => setShowSearchResults(false)}
                  >
                    ×
                  </button>
                </div>
                <div className="search-no-results">
                  <p>No products found for "{searchQuery}"</p>
                  <p>Try different keywords or browse our categories</p>
                </div>
              </div>
            )}
          </form>
        </div>
        <div className="header-main-center">
          <Link to="/" className="header-logo">
            <img src="/design-excellence-logo.png" alt="Design Excellence Logo" className="header-logo-img" />
          </Link>
        </div>
        <div className="header-main-right">
          <Link to="/account" className="header-icon-btn" title="Account">
            <svg className="header-icon-svg" width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
              <circle cx="11" cy="7" r="4" stroke="currentColor" stroke-width="2"/>
              <path d="M2 20c0-4 4-7 9-7s9 3 9 7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </Link>
          <Link to="/cart" className="header-icon-btn" title="Cart">
            <svg className="header-icon-svg" width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="3" y="6" width="16" height="12" rx="2" stroke="currentColor" stroke-width="2"/>
              <path d="M7 10h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              <circle cx="7" cy="18" r="1" fill="currentColor"/>
              <circle cx="15" cy="18" r="1" fill="currentColor"/>
            </svg>
          </Link>
          <Link to="/contact" className="header-icon-btn" title="Contact">
            <svg className="header-icon-svg" width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect x="3" y="5" width="16" height="12" rx="2" stroke="currentColor" stroke-width="2"/>
              <path d="M3 7l8 6 8-6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </Link>
        </div>
      </div>
      {/* Navigation Bar */}
      <nav 
        className="header-nav-bar"
        style={{
          backgroundColor: bannerColors.navBgColor,
          color: bannerColors.navTextColor
        }}
      >
        <Link to="/" className="header-nav-link" style={{ color: bannerColors.navTextColor }}>HOME</Link>
        <Link to="/products" className="header-nav-link" style={{ color: bannerColors.navTextColor }}>PRODUCTS</Link>
        <Link to="/custom-furniture" className="header-nav-link" style={{ color: bannerColors.navTextColor }}>3D CUSTOM FURNITURE</Link>
        <Link to="/gallery" className="header-nav-link" style={{ color: bannerColors.navTextColor }}>GALLERY</Link>
        <Link to="/about" className="header-nav-link" style={{ color: bannerColors.navTextColor }}>ABOUT US</Link>
        <Link to="/contact" className="header-nav-link" style={{ color: bannerColors.navTextColor }}>CONTACT US</Link>
        <Link to="/payments" className="header-nav-link" style={{ color: bannerColors.navTextColor }}>PAYMENTS</Link>
              </nav>
      </header>
    </>
  );
};

export default Header; 