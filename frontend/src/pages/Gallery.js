import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import '../styles/gallery.css';
import api from '../services/api';

const Gallery = () => {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const [visibleCount, setVisibleCount] = useState(9);
  const [galleryImages, setGalleryImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const galleryRef = useRef(null);

  // Generate categories dynamically from gallery data
  const categories = useMemo(() => {
    const categorySet = new Set();
    galleryImages.forEach(img => categorySet.add(img.category));
    
    const dynamicCategories = Array.from(categorySet).map(cat => ({
      id: cat,
      name: cat.charAt(0).toUpperCase() + cat.slice(1)
    }));
    
    return [
      { id: 'all', name: 'All' },
      ...dynamicCategories
    ];
  }, [galleryImages]);

  // Fetch gallery data from API
  useEffect(() => {
    const fetchGalleryData = async () => {
      try {
        setLoading(true);
        const result = await api.getGallery();
        
        if (result.success && result.data) {
          // Transform API data to match expected format
          const transformedData = result.data.map(item => ({
            id: item.id,
            src: item.mainImageUrl,
            category: item.category,
            title: item.title,
            description: item.description,
            tags: item.tags || [],
            thumbnailUrls: item.thumbnailUrls || []
          }));
          setGalleryImages(transformedData);
        } else {
          setError('Failed to load gallery data');
        }
      } catch (err) {
        console.error('Gallery fetch error:', err);
        setError('Error loading gallery data');
      } finally {
        setLoading(false);
      }
    };

    fetchGalleryData();
  }, []);

  const filtered = useMemo(() => {
    return galleryImages.filter((img) => {
      const categoryMatch = selectedCategory === 'all' || img.category === selectedCategory;
      const q = query.trim().toLowerCase();
      const searchMatch = q.length === 0 || img.title.toLowerCase().includes(q) || img.tags?.some(t => t.toLowerCase().includes(q));
      return categoryMatch && searchMatch;
    });
  }, [selectedCategory, query, galleryImages]);

  const visibleImages = filtered.slice(0, visibleCount);

  // Simple enter animations
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && entry.target.classList.add('animate-in')),
      { threshold: 0.1 }
    );
    const items = galleryRef.current?.querySelectorAll('.gallery-card');
    items?.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [visibleImages]);

  const openLightboxAt = (index) => {
    setLightboxIndex(index);
    document.body.style.overflow = 'hidden';
  };

  const closeLightbox = () => {
    setLightboxIndex(null);
    document.body.style.overflow = 'unset';
  };

  const showPrev = (e) => {
    e?.stopPropagation();
    setLightboxIndex((prev) => (prev === null ? null : (prev - 1 + filtered.length) % filtered.length));
  };

  const showNext = (e) => {
    e?.stopPropagation();
    setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % filtered.length));
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') showPrev();
      if (e.key === 'ArrowRight') showNext();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [filtered.length]);

  // Count images per category for chips
  const counts = useMemo(() => {
    const map = { all: galleryImages.length };
    galleryImages.forEach((img) => {
      map[img.category] = (map[img.category] || 0) + 1;
    });
    return map;
  }, [galleryImages]);

  return (
    <div className="gallery-page">
      <div className="container">
        <div className="gallery-header">
          <div className="breadcrumb"><Link to="/">Home</Link> / <span>Gallery</span></div>
          <h1 className="gallery-title">Project Gallery</h1>
          <p className="gallery-subtitle">Inspiration from recent builds and office makeovers</p>
        </div>

        <div className="gallery-controls">
          <div className="filter-row">
            <div className="filter-tabs">
              {categories.map((c) => (
                <button key={c.id} className={`filter-tab ${selectedCategory === c.id ? 'active' : ''}`} onClick={() => setSelectedCategory(c.id)}>
                  {c.name} <span className="chip-count">{counts[c.id] || 0}</span>
                </button>
              ))}
            </div>
            <div className="search-box">
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search chairs, desks, storage..." aria-label="Search gallery" />
            </div>
          </div>
        </div>

        {/* Loading and Error States */}
        {loading && (
          <div className="loading-state">
            <p>Loading gallery...</p>
          </div>
        )}
        
        {error && (
          <div className="error-state">
            <p>Error: {error}</p>
          </div>
        )}
        
        {/* Modern Gallery Grid */}
        {!loading && !error && (
          <div className="gallery-grid" ref={galleryRef}>
            {visibleImages.length === 0 && (
              <div className="no-results">
                <div className="no-results-content">
                  <div className="no-results-icon">📷</div>
                  <h3>No gallery items found</h3>
                  <p>Try adjusting your search or filter criteria</p>
                </div>
              </div>
            )}
            {visibleImages.map((image, idx) => (
              <article key={image.id} className="gallery-card" onClick={() => openLightboxAt(idx)}>
                <div className="card-image-container">
                  <img src={image.src} alt={image.title} loading="lazy" />
                  <div className="card-overlay">
                    <div className="overlay-content">
                      <span className="view-details">View Details</span>
                    </div>
                  </div>
                  <div className="category-badge">{image.category}</div>
                </div>
                <div className="card-content">
                  <h3 className="card-title">{image.title}</h3>
                  <p className="card-description">{image.description?.substring(0, 100)}...</p>
                  <div className="card-tags">
                    {image.tags?.slice(0, 3).map((t) => (
                      <span key={t} className="tag">{t}</span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loading && !error && visibleCount < filtered.length && (
          <div className="load-more-wrap">
            <button className="btn" onClick={() => setVisibleCount((c) => c + 9)}>Load more</button>
          </div>
        )}
      </div>

      {/* Lightbox */}
      {lightboxIndex !== null && (
        <div className="modal-overlay" onClick={closeLightbox}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={closeLightbox}>×</button>
            <button className="nav prev" onClick={showPrev} aria-label="Previous">‹</button>
            <button className="nav next" onClick={showNext} aria-label="Next">›</button>

            {/* Template Layout */}
            <div className="modal-body mock-layout">
              {/* Left: Large image */}
              <figure className="mock-visual-large">
                <img src={filtered[lightboxIndex].src} alt={filtered[lightboxIndex].title} />
              </figure>

              {/* Right: Horizontal thumbnails */}
              <div className="mock-thumb-row">
                {(() => {
                  const currentItem = filtered[lightboxIndex];
                  const thumbnails = currentItem?.thumbnailUrls || [];
                  const allImages = [currentItem?.src, ...thumbnails].filter(Boolean);
                  
                  return allImages.slice(0, 5).map((imgSrc, i) => (
                    <button
                      key={i}
                      className={`mini-thumb ${i === 0 ? 'active' : ''}`}
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        // For now, just show the main image
                        // In a full implementation, you'd switch between main and thumbnail images
                      }}
                      aria-label={`Thumbnail ${i + 1}`}
                    >
                      <img src={imgSrc} alt={`Thumbnail ${i + 1}`} />
                    </button>
                  ));
                })()}
              </div>

              {/* Bottom: Details spanning full width */}
              <div className="mock-details">
                <h1 className="detail-heading centered">{filtered[lightboxIndex].title}</h1>
                <div className="detail-tags centered">
                  {filtered[lightboxIndex].tags?.map((t) => (
                    <span key={t} className="tag">{t}</span>
                  ))}
                </div>
                {filtered[lightboxIndex].description && (
                  <p className="detail-description centered-text">{filtered[lightboxIndex].description}</p>
                )}
                <div className="detail-actions centered">
                  <Link to="/products" className="btn" onClick={closeLightbox}>View Products</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Gallery;
