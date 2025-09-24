// AdminCMS.js - Handles Admin Content Management (Testimonials, etc.)

// --- Testimonials Management ---

// Fetch testimonials from backend
async function fetchTestimonials() {
    const res = await fetch('/api/admin/testimonials');
    if (!res.ok) throw new Error('Failed to fetch testimonials');
    return res.json();
}

// Add a new testimonial
async function addTestimonial(formData) {
    const res = await fetch('/api/admin/testimonials', {
        method: 'POST',
        body: formData,
    });
    if (!res.ok) throw new Error('Failed to add testimonial');
    return res.json();
}

// Delete a testimonial
async function deleteTestimonial(id) {
    const res = await fetch(`/api/admin/testimonials/${id}`, {
        method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete testimonial');
    return res.json();
}

// Render testimonials in the admin tab
async function renderTestimonialsAdmin() {
    const container = document.getElementById('admin-testimonials-list');
    container.innerHTML = 'Loading...';
    try {
        const testimonials = await fetchTestimonials();
        if (testimonials.length === 0) {
            container.innerHTML = '<p>No testimonials yet.</p>';
            return;
        }
        container.innerHTML = testimonials.map(t => `
            <div class="testimonial-admin-item">
                <img src="${t.imageUrl || '/public/img/logo.png'}" alt="${t.name}" width="60" height="60" style="border-radius:50%;object-fit:cover;">
                <div><strong>${t.name}</strong><br><small>${t.title || ''}</small></div>
                <blockquote>${t.text}</blockquote>
                <button onclick="deleteTestimonialHandler('${t.id}')">Delete</button>
            </div>
        `).join('');
    } catch (err) {
        container.innerHTML = '<p style="color:red">Error loading testimonials.</p>';
    }
}

// Handle testimonial form submit
async function handleTestimonialFormSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    try {
        await addTestimonial(formData);
        form.reset();
        renderTestimonialsAdmin();
    } catch (err) {
        alert('Failed to add testimonial.');
    }
}

// Delete handler
async function deleteTestimonialHandler(id) {
    if (!confirm('Delete this testimonial?')) return;
    try {
        await deleteTestimonial(id);
        renderTestimonialsAdmin();
    } catch (err) {
        alert('Failed to delete testimonial.');
    }
}

// --- Header Offer Bar Management ---

// Fetch header offer bar settings from backend
async function fetchHeaderOfferBar() {
    const res = await fetch('/api/admin/header-offer-bar');
    if (!res.ok) throw new Error('Failed to fetch header offer bar settings');
    return res.json();
}

// Save header offer bar settings
async function saveHeaderOfferBar(formData) {
    const res = await fetch('/api/admin/header-offer-bar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
    });
    if (!res.ok) throw new Error('Failed to save header offer bar settings');
    return res.json();
}

// Load header offer bar settings into form
async function loadHeaderOfferBarSettings() {
    try {
        const settings = await fetchHeaderOfferBar();
        if (settings) {
            document.getElementById('header-offer-text').value = settings.offerText || '';
            document.getElementById('header-offer-button-text').value = settings.buttonText || '';
            document.getElementById('header-offer-start-date').value = settings.startDate || '';
            document.getElementById('header-offer-end-date').value = settings.endDate || '';
            document.getElementById('header-offer-status').value = settings.status || 'active';
            document.getElementById('header-offer-background-color').value = settings.backgroundColor || '#ffc107';
            document.getElementById('header-offer-text-color').value = settings.textColor || '#ffffff';
            
            // Update preview
            updateHeaderOfferPreview();
        }
    } catch (err) {
        console.error('Error loading header offer bar settings:', err);
    }
}

// Update the preview of the header offer bar
function updateHeaderOfferPreview() {
    const offerText = document.getElementById('header-offer-text').value || 'SPECIAL OFFER Get 25% off premium office furniture collections - Limited time offer ending soon!';
    const buttonText = document.getElementById('header-offer-button-text').value || 'Shop Now';
    const backgroundColor = document.getElementById('header-offer-background-color').value || '#ffc107';
    const textColor = document.getElementById('header-offer-text-color').value || '#ffffff';
    
    const preview = document.getElementById('header-offer-preview');
    const previewText = document.getElementById('preview-offer-text');
    const previewButton = document.getElementById('preview-button-text');
    
    if (preview && previewText && previewButton) {
        preview.style.backgroundColor = backgroundColor;
        preview.style.color = textColor;
        previewText.textContent = offerText;
        previewButton.textContent = buttonText;
    }
}

// Handle header offer bar form submit
async function handleHeaderOfferFormSubmit(e) {
    e.preventDefault();
    const form = e.target;
    
    // Collect form data as an object
    const formData = {
        offerText: form.querySelector('[name="offerText"]').value,
        buttonText: form.querySelector('[name="buttonText"]').value,
        startDate: form.querySelector('[name="startDate"]').value,
        endDate: form.querySelector('[name="endDate"]').value,
        status: form.querySelector('[name="status"]').value,
        backgroundColor: form.querySelector('[name="backgroundColor"]').value,
        textColor: form.querySelector('[name="textColor"]').value
    };
    
    const statusDiv = document.getElementById('header-offer-status-message');
    
    try {
        await saveHeaderOfferBar(formData);
        statusDiv.innerHTML = '<p style="color: green; margin-top: 1em;">Header offer bar settings saved successfully!</p>';
        
        // Auto-hide success message after 3 seconds
        setTimeout(() => {
            statusDiv.innerHTML = '';
        }, 3000);
    } catch (err) {
        statusDiv.innerHTML = '<p style="color: red; margin-top: 1em;">Failed to save header offer bar settings.</p>';
    }
}

// --- Gallery Management ---

// Fetch gallery images from backend
async function fetchGalleryImages() {
    const res = await fetch('/api/admin/gallery');
    if (!res.ok) throw new Error('Failed to fetch gallery images');
    return res.json();
}

// Add a new gallery image
async function addGalleryImage(formData) {
    const res = await fetch('/api/admin/gallery', {
        method: 'POST',
        body: formData,
    });
    if (!res.ok) throw new Error('Failed to add gallery image');
    return res.json();
}

// Update a gallery image
async function updateGalleryImage(id, formData) {
    const res = await fetch(`/api/admin/gallery/${id}`, {
        method: 'PUT',
        body: formData,
    });
    if (!res.ok) throw new Error('Failed to update gallery image');
    return res.json();
}

// Delete a gallery image
async function deleteGalleryImage(id) {
    const res = await fetch(`/api/admin/gallery/${id}`, {
        method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete gallery image');
    return res.json();
}

// Render gallery images in the admin tab
async function renderGalleryAdmin() {
    const container = document.getElementById('gallery-status');
    if (!container) return;
    
    container.innerHTML = 'Loading...';
    try {
        const images = await fetchGalleryImages();
        if (images.length === 0) {
            container.innerHTML = '<p>No gallery images yet.</p>';
            return;
        }
        container.innerHTML = `
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1.5em;">
                ${images.map(img => `
                    <div class="gallery-admin-item" style="border: 1px solid #ddd; padding: 1.5em; border-radius: 8px; background: white;">
                        <div style="margin-bottom: 1em;">
                            <img src="${img.mainImageUrl}" alt="${img.title}" style="width: 100%; height: 200px; object-fit: cover; border-radius: 6px;">
                        </div>
                        <h4 style="margin: 0 0 0.5em 0; color: #333;">${img.title}</h4>
                        <p style="margin: 0 0 0.5em 0; color: #666; font-size: 0.9em;"><strong>Category:</strong> ${img.category}</p>
                        <p style="margin: 0 0 0.5em 0; color: #666; font-size: 0.9em;"><strong>Tags:</strong> ${img.tags ? img.tags.join(', ') : 'None'}</p>
                        <p style="margin: 0 0 1em 0; color: #666; font-size: 0.9em;"><strong>Description:</strong> ${img.description || 'No description'}</p>
                        
                        <div style="margin-bottom: 1em;">
                            <strong style="color: #333; font-size: 0.9em;">Thumbnails (${img.thumbnailUrls ? img.thumbnailUrls.length : 0}):</strong>
                            <div style="display: flex; flex-wrap: wrap; gap: 0.5em; margin-top: 0.5em;">
                                ${img.thumbnailUrls && img.thumbnailUrls.length > 0 ? 
                                    img.thumbnailUrls.map(thumb => `
                                        <img src="${thumb}" alt="Thumbnail" style="width: 50px; height: 40px; object-fit: cover; border-radius: 4px; border: 1px solid #ddd;">
                                    `).join('') : 
                                    '<span style="color: #999; font-size: 0.8em;">No thumbnails</span>'
                                }
                            </div>
                        </div>
                        
                        <div style="display: flex; gap: 0.5em;">
                            <button onclick="editGalleryItem('${img.id}')" style="background: #007bff; color: white; border: none; padding: 0.5em 1em; border-radius: 4px; cursor: pointer; font-size: 0.9em;">Edit</button>
                            <button onclick="deleteGalleryHandler('${img.id}')" style="background: #dc3545; color: white; border: none; padding: 0.5em 1em; border-radius: 4px; cursor: pointer; font-size: 0.9em;">Delete</button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    } catch (err) {
        container.innerHTML = '<p style="color:red">Error loading gallery images.</p>';
    }
}

// Edit gallery item - populate form with existing data
function editGalleryItem(id) {
    // This function will be implemented to populate the form with existing data
    // For now, we'll show an alert
    alert('Edit functionality will be implemented. Item ID: ' + id);
}

// Handle gallery form submit
async function handleGalleryFormSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    
    // Validate that main image is selected
    const mainImage = formData.get('mainImage');
    if (!mainImage || mainImage.size === 0) {
        alert('Please select a main image.');
        return;
    }
    
    // Validate that title and category are provided
    const title = formData.get('title');
    const category = formData.get('category');
    if (!title || !category) {
        alert('Please provide a title and select a category.');
        return;
    }
    
    try {
        await addGalleryImage(formData);
        form.reset();
        // Clear thumbnail preview
        const thumbnailPreview = document.getElementById('thumbnail-preview-container');
        if (thumbnailPreview) {
            thumbnailPreview.innerHTML = '<span id="no-thumbnails-text">No thumbnails selected</span>';
        }
        renderGalleryAdmin();
        alert('Gallery item added successfully!');
    } catch (err) {
        alert('Failed to add gallery item: ' + err.message);
    }
}

// Delete gallery handler
async function deleteGalleryHandler(id) {
    if (!confirm('Are you sure you want to delete this gallery item? This action cannot be undone.')) return;
    try {
        await deleteGalleryImage(id);
        renderGalleryAdmin();
        alert('Gallery item deleted successfully!');
    } catch (err) {
        alert('Failed to delete gallery item: ' + err.message);
    }
}

// Thumbnail preview functionality
function setupThumbnailPreview() {
    const thumbnailInput = document.getElementById('gallery-thumbnails');
    if (thumbnailInput) {
        thumbnailInput.addEventListener('change', function(e) {
            const files = e.target.files;
            const previewContainer = document.getElementById('thumbnail-preview-container');
            const noThumbnailsText = document.getElementById('no-thumbnails-text');
            
            if (files.length > 0) {
                // Hide "no thumbnails" text
                if (noThumbnailsText) noThumbnailsText.style.display = 'none';
                
                // Clear existing preview
                previewContainer.innerHTML = '';
                
                // Show preview for each selected file
                Array.from(files).forEach((file, index) => {
                    if (index >= 8) return; // Limit to 8 images
                    
                    const reader = new FileReader();
                    reader.onload = function(e) {
                        const img = document.createElement('img');
                        img.src = e.target.result;
                        img.style.width = '80px';
                        img.style.height = '60px';
                        img.style.objectFit = 'cover';
                        img.style.borderRadius = '4px';
                        img.style.border = '1px solid #ddd';
                        img.alt = `Thumbnail ${index + 1}`;
                        previewContainer.appendChild(img);
                    };
                    reader.readAsDataURL(file);
                });
                
                // Show count
                const countText = document.createElement('div');
                countText.style.width = '100%';
                countText.style.textAlign = 'center';
                countText.style.marginTop = '0.5em';
                countText.style.fontSize = '0.8em';
                countText.style.color = '#666';
                countText.textContent = `${files.length} thumbnail(s) selected`;
                previewContainer.appendChild(countText);
            } else {
                // Show "no thumbnails" text
                if (noThumbnailsText) noThumbnailsText.style.display = 'block';
                previewContainer.innerHTML = '<span id="no-thumbnails-text">No thumbnails selected</span>';
            }
        });
    }
}

// --- About Us Management ---

// Fetch about us content from backend
async function fetchAboutUsContent() {
    const res = await fetch('/api/admin/about');
    if (!res.ok) throw new Error('Failed to fetch about us content');
    return res.json();
}

// Save about us content
async function saveAboutUsContent(formData) {
    const res = await fetch('/api/admin/about', {
        method: 'POST',
        body: formData,
    });
    if (!res.ok) throw new Error('Failed to save about us content');
    return res.json();
}

// Load about us content into form
async function loadAboutUsContent() {
    try {
        const content = await fetchAboutUsContent();
        if (content) {
            // Story Section
            document.getElementById('story-title').value = content.StoryTitle || '';
            document.getElementById('story-subtitle').value = content.StorySubtitle || '';
            document.getElementById('story-description').value = content.StoryDescription || '';
            document.getElementById('projects-count').value = content.ProjectsCount || '';
            document.getElementById('clients-count').value = content.ClientsCount || '';
            
            // Mission Section
            document.getElementById('mission-title').value = content.MissionTitle || '';
            document.getElementById('mission-description').value = content.MissionDescription || '';
            document.getElementById('feature-1').value = content.Feature1 || '';
            document.getElementById('feature-2').value = content.Feature2 || '';
            document.getElementById('feature-3').value = content.Feature3 || '';
            
            // Values Section
            document.getElementById('values-title').value = content.ValuesTitle || '';
            document.getElementById('value-1-title').value = content.Value1Title || '';
            document.getElementById('value-1-description').value = content.Value1Description || '';
            document.getElementById('value-2-title').value = content.Value2Title || '';
            document.getElementById('value-2-description').value = content.Value2Description || '';
            document.getElementById('value-3-title').value = content.Value3Title || '';
            document.getElementById('value-3-description').value = content.Value3Description || '';
            document.getElementById('value-4-title').value = content.Value4Title || '';
            document.getElementById('value-4-description').value = content.Value4Description || '';
            
            // Philosophy Section
            document.getElementById('philosophy-title').value = content.PhilosophyTitle || '';
            document.getElementById('philosophy-subtitle').value = content.PhilosophySubtitle || '';
            document.getElementById('philosophy-description').value = content.PhilosophyDescription || '';
            document.getElementById('typo-1-title').value = content.Typo1Title || '';
            document.getElementById('typo-1-description').value = content.Typo1Description || '';
            document.getElementById('typo-2-title').value = content.Typo2Title || '';
            document.getElementById('typo-2-description').value = content.Typo2Description || '';
            document.getElementById('typo-3-title').value = content.Typo3Title || '';
            document.getElementById('typo-3-description').value = content.Typo3Description || '';

            // Layout
            const layoutSelect = document.getElementById('about-layout');
            if (layoutSelect) layoutSelect.value = content.Layout || 'default';
        }
    } catch (err) {
        console.error('Error loading about us content:', err);
    }
}

// Handle about us form submit
async function handleAboutUsFormSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const statusDiv = document.getElementById('about-status');
    
    try {
        await saveAboutUsContent(formData);
        statusDiv.innerHTML = '<p style="color: green;">About Us content saved successfully!</p>';
    } catch (err) {
        statusDiv.innerHTML = '<p style="color: red;">Failed to save About Us content.</p>';
    }
}

// --- Testimonials Design Management ---

// Fetch testimonials design settings from backend
async function fetchTestimonialsDesignSettings() {
    const res = await fetch('/api/admin/testimonials-design');
    if (!res.ok) throw new Error('Failed to fetch testimonials design settings');
    return res.json();
}

// Save testimonials design settings
async function saveTestimonialsDesignSettings(formData) {
    const res = await fetch('/api/admin/testimonials-design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
    });
    if (!res.ok) throw new Error('Failed to save testimonials design settings');
    return res.json();
}

// Load testimonials design settings into form
async function loadTestimonialsDesignSettings() {
    try {
        const settings = await fetchTestimonialsDesignSettings();
        if (settings) {
            // Theme and Layout
            document.getElementById('testimonials-theme').value = settings.theme || 'default';
            document.getElementById('testimonials-layout').value = settings.layout || 'grid';
            document.getElementById('testimonials-per-row').value = settings.perRow || '3';
            document.getElementById('testimonials-animation').value = settings.animation || 'none';
            
            // Colors
            document.getElementById('testimonials-bg-color').value = settings.bgColor || '#ffffff';
            document.getElementById('testimonials-text-color').value = settings.textColor || '#333333';
            document.getElementById('testimonials-accent-color').value = settings.accentColor || '#ffc107';
            document.getElementById('testimonials-border-radius').value = settings.borderRadius || '8';
            
            // Display Options
            document.getElementById('testimonials-show-rating').checked = settings.showRating !== false;
            document.getElementById('testimonials-show-image').checked = settings.showImage !== false;
            document.getElementById('testimonials-show-title').checked = settings.showTitle !== false;
            
            // Text Alignment
            const alignEl = document.getElementById('testimonials-text-align');
            if (alignEl) alignEl.value = settings.textAlign || 'left';
            
            // Update preview
            updateTestimonialsPreview();
        }
    } catch (err) {
        console.error('Error loading testimonials design settings:', err);
    }
}

// Update the preview of the testimonials
function updateTestimonialsPreview() {
    const theme = document.getElementById('testimonials-theme').value || 'default';
    const layout = document.getElementById('testimonials-layout').value || 'grid';
    const perRow = document.getElementById('testimonials-per-row').value || '3';
    const animation = document.getElementById('testimonials-animation').value || 'none';
    const bgColor = document.getElementById('testimonials-bg-color').value || '#ffffff';
    const textColor = document.getElementById('testimonials-text-color').value || '#333333';
    const accentColor = document.getElementById('testimonials-accent-color').value || '#ffc107';
    const borderRadius = document.getElementById('testimonials-border-radius').value || '8';
    const showRating = document.getElementById('testimonials-show-rating').checked;
    const showImage = document.getElementById('testimonials-show-image').checked;
    const showTitle = document.getElementById('testimonials-show-title').checked;
    const textAlign = (document.getElementById('testimonials-text-align')?.value) || 'left';
    
    const previewContainer = document.getElementById('testimonials-preview');
    const previewContent = document.getElementById('testimonials-preview-content');
    
    if (previewContainer && previewContent) {
        // Apply container styles
        previewContainer.style.backgroundColor = bgColor;
        previewContainer.style.color = textColor;
        
        // Generate preview content based on theme
        const previewHTML = generateTestimonialsPreviewHTML(theme, layout, perRow, animation, bgColor, textColor, accentColor, borderRadius, showRating, showImage, showTitle, textAlign);
        previewContent.innerHTML = previewHTML;
        
        // Apply animation class if specified
        if (animation !== 'none') {
            previewContent.className = `testimonials-preview-${animation}`;
        }
    }
}

// Generate preview HTML based on theme and settings
function generateTestimonialsPreviewHTML(theme, layout, perRow, animation, bgColor, textColor, accentColor, borderRadius, showRating, showImage, showTitle, textAlign) {
    const sampleTestimonials = [
        { name: 'John Smith', title: 'CEO, TechCorp', text: 'Amazing service and quality products!', rating: 5, image: '/public/img/logo.png' },
        { name: 'Sarah Johnson', title: 'Design Manager', text: 'Exceeded all our expectations.', rating: 5, image: '/public/img/logo.png' },
        { name: 'Mike Wilson', title: 'Project Lead', text: 'Professional and reliable team.', rating: 4, image: '/public/img/logo.png' }
    ];
    
    let html = '';
    
    switch (theme) {
        case 'modern':
            html = generateModernThemeHTML(sampleTestimonials, layout, perRow, bgColor, textColor, accentColor, borderRadius, showRating, showImage, showTitle, textAlign);
            break;
        case 'minimal':
            html = generateMinimalThemeHTML(sampleTestimonials, layout, perRow, bgColor, textColor, accentColor, borderRadius, showRating, showImage, showTitle, textAlign);
            break;
        case 'elegant':
            html = generateElegantThemeHTML(sampleTestimonials, layout, perRow, bgColor, textColor, accentColor, borderRadius, showRating, showImage, showTitle, textAlign);
            break;
        case 'bold':
            html = generateBoldThemeHTML(sampleTestimonials, layout, perRow, bgColor, textColor, accentColor, borderRadius, showRating, showImage, showTitle, textAlign);
            break;
        default:
            html = generateDefaultThemeHTML(sampleTestimonials, layout, perRow, bgColor, textColor, accentColor, borderRadius, showRating, showImage, showTitle, textAlign);
    }
    
    return html;
}

// Theme-specific HTML generators
function generateDefaultThemeHTML(testimonials, layout, perRow, bgColor, textColor, accentColor, borderRadius, showRating, showImage, showTitle, textAlign) {
    const gridClass = `grid-cols-${perRow}`;
    return `
        <div class="testimonials-container" style="display: grid; grid-template-columns: repeat(${perRow}, 1fr); gap: 20px;">
            ${testimonials.map(t => `
                <div class="testimonial-item" style="background: white; padding: 20px; border-radius: ${borderRadius}px; border: 1px solid #ddd; box-shadow: 0 2px 4px rgba(0,0,0,0.1); text-align: ${textAlign};">
                    ${showImage ? `<img src="${t.image}" alt="${t.name}" style="width: 60px; height: 60px; border-radius: 50%; object-fit: cover; margin-bottom: 15px;">` : ''}
                    <div class="testimonial-content">
                        <p style="margin-bottom: 15px; font-style: italic;">"${t.text}"</p>
                        <div class="testimonial-author">
                            <strong style="color: ${accentColor};">${t.name}</strong>
                            ${showTitle ? `<br><small style="color: #666;">${t.title}</small>` : ''}
                        </div>
                        ${showRating ? `<div class="stars" style="color: ${accentColor}; margin-top: 10px;">${'★'.repeat(t.rating)}</div>` : ''}
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function generateModernThemeHTML(testimonials, layout, perRow, bgColor, textColor, accentColor, borderRadius, showRating, showImage, showTitle, textAlign) {
    return `
        <div class="testimonials-container" style="display: grid; grid-template-columns: repeat(${perRow}, 1fr); gap: 25px;">
            ${testimonials.map(t => `
                <div class="testimonial-item" style="background: linear-gradient(135deg, white 0%, #f8f9fa 100%); padding: 25px; border-radius: ${borderRadius}px; border: none; box-shadow: 0 8px 25px rgba(0,0,0,0.1); transition: transform 0.3s ease;">
                    ${showImage ? `<div style="text-align: ${textAlign}; margin-bottom: 20px;"><img src="${t.image}" alt="${t.name}" style="width: 80px; height: 80px; border-radius: 50%; object-fit: cover; border: 4px solid ${accentColor};"></div>` : ''}
                    <div class="testimonial-content" style="text-align: ${textAlign};">
                        <p style="margin-bottom: 20px; font-style: italic; font-size: 16px; line-height: 1.6;">"${t.text}"</p>
                        <div class="testimonial-author">
                            <strong style="color: ${accentColor}; font-size: 18px;">${t.name}</strong>
                            ${showTitle ? `<br><small style="color: #666; font-size: 14px;">${t.title}</small>` : ''}
                        </div>
                        ${showRating ? `<div class="stars" style="color: ${accentColor}; margin-top: 15px; font-size: 20px;">${'★'.repeat(t.rating)}</div>` : ''}
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function generateMinimalThemeHTML(testimonials, layout, perRow, bgColor, textColor, accentColor, borderRadius, showRating, showImage, showTitle, textAlign) {
    return `
        <div class="testimonials-container" style="display: grid; grid-template-columns: repeat(${perRow}, 1fr); gap: 30px;">
            ${testimonials.map(t => `
                <div class="testimonial-item" style="background: transparent; padding: 20px; border-radius: 0; border-left: 3px solid ${accentColor}; box-shadow: none;">
                    <div class="testimonial-content" style="text-align: ${textAlign};">
                        <p style="margin-bottom: 20px; font-style: normal; font-size: 16px; line-height: 1.7; color: ${textColor};">"${t.text}"</p>
                        <div class="testimonial-author" style="display: flex; align-items: center; gap: 15px;">
                            ${showImage ? `<img src="${t.image}" alt="${t.name}" style="width: 50px; height: 50px; border-radius: 50%; object-fit: cover;">` : ''}
                            <div>
                                <strong style="color: ${textColor}; font-size: 16px;">${t.name}</strong>
                                ${showTitle ? `<br><small style="color: #888; font-size: 14px;">${t.title}</small>` : ''}
                            </div>
                        </div>
                        ${showRating ? `<div class="stars" style="color: ${accentColor}; margin-top: 15px; font-size: 16px;">${'★'.repeat(t.rating)}</div>` : ''}
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function generateElegantThemeHTML(testimonials, layout, perRow, bgColor, textColor, accentColor, borderRadius, showRating, showImage, showTitle, textAlign) {
    return `
        <div class="testimonials-container" style="display: grid; grid-template-columns: repeat(${perRow}, 1fr); gap: 25px;">
            ${testimonials.map(t => `
                <div class="testimonial-item" style="background: white; padding: 30px; border-radius: ${borderRadius}px; border: 1px solid #e0e0e0; box-shadow: 0 4px 20px rgba(0,0,0,0.08); position: relative;">
                    <div style="position: absolute; top: -15px; left: 30px; background: ${accentColor}; color: white; padding: 8px 15px; border-radius: 20px; font-size: 24px;">"</div>
                    <div class="testimonial-content" style="margin-top: 20px; text-align: ${textAlign};">
                        <p style="margin-bottom: 25px; font-style: italic; font-size: 16px; line-height: 1.8; color: ${textColor};">${t.text}</p>
                        <div class="testimonial-author" style="border-top: 1px solid #f0f0f0; padding-top: 20px;">
                            ${showImage ? `<img src="${t.image}" alt="${t.name}" style="width: 60px; height: 60px; border-radius: 50%; object-fit: cover; float: left; margin-right: 15px;">` : ''}
                            <div style="overflow: hidden;">
                                <strong style="color: ${accentColor}; font-size: 18px;">${t.name}</strong>
                                ${showTitle ? `<br><small style="color: #666; font-size: 14px; font-weight: 500;">${t.title}</small>` : ''}
                            </div>
                        </div>
                        ${showRating ? `<div class="stars" style="color: ${accentColor}; margin-top: 15px; font-size: 18px;">${'★'.repeat(t.rating)}</div>` : ''}
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function generateBoldThemeHTML(testimonials, layout, perRow, bgColor, textColor, accentColor, borderRadius, showRating, showImage, showTitle, textAlign) {
    return `
        <div class="testimonials-container" style="display: grid; grid-template-columns: repeat(${perRow}, 1fr); gap: 20px;">
            ${testimonials.map(t => `
                <div class="testimonial-item" style="background: ${accentColor}; color: white; padding: 25px; border-radius: ${borderRadius}px; border: none; box-shadow: 0 6px 20px rgba(0,0,0,0.2); transform: rotate(-1deg);">
                    ${showImage ? `<div style="text-align: ${textAlign}; margin-bottom: 20px;"><img src="${t.image}" alt="${t.name}" style="width: 70px; height: 70px; border-radius: 50%; object-fit: cover; border: 3px solid white; box-shadow: 0 4px 10px rgba(0,0,0,0.2);"></div>` : ''}
                    <div class="testimonial-content" style="text-align: ${textAlign};">
                        <p style="margin-bottom: 20px; font-style: italic; font-size: 18px; line-height: 1.6; font-weight: 500;">"${t.text}"</p>
                        <div class="testimonial-author">
                            <strong style="color: white; font-size: 20px; text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">${t.name}</strong>
                            ${showTitle ? `<br><small style="color: rgba(255,255,255,0.9); font-size: 14px;">${t.title}</small>` : ''}
                        </div>
                        ${showRating ? `<div class="stars" style="color: white; margin-top: 15px; font-size: 22px; text-shadow: 1px 1px 2px rgba(0,0,0,0.3);">${'★'.repeat(t.rating)}</div>` : ''}
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

// Handle testimonials design form submit
async function handleTestimonialsDesignFormSubmit(e) {
    e.preventDefault();
    const form = e.target;
    
    // Collect form data as an object
    const formData = {
        theme: form.querySelector('[name="theme"]').value,
        layout: form.querySelector('[name="layout"]').value,
        perRow: form.querySelector('[name="perRow"]').value,
        animation: form.querySelector('[name="animation"]').value,
        bgColor: form.querySelector('[name="bgColor"]').value,
        textColor: form.querySelector('[name="textColor"]').value,
        accentColor: form.querySelector('[name="accentColor"]').value,
        borderRadius: form.querySelector('[name="borderRadius"]').value,
        showRating: form.querySelector('[name="showRating"]').checked,
        showImage: form.querySelector('[name="showImage"]').checked,
        showTitle: form.querySelector('[name="showTitle"]').checked,
        textAlign: form.querySelector('[name="textAlign"]').value
    };
    
    const statusDiv = document.getElementById('testimonials-design-status-message');
    
    try {
        await saveTestimonialsDesignSettings(formData);
        statusDiv.innerHTML = '<p style="color: green; margin-top: 1em;">Testimonials design settings saved successfully!</p>';
        
        // Auto-hide success message after 3 seconds
        setTimeout(() => {
            statusDiv.innerHTML = '';
        }, 3000);
    } catch (err) {
        statusDiv.innerHTML = '<p style="color: red; margin-top: 1em;">Failed to save testimonials design settings.</p>';
    }
}

// --- Hero Banner Management ---

// Fetch hero banner settings from backend
async function fetchHeroBannerSettings() {
    const res = await fetch('/api/admin/hero-banner');
    if (!res.ok) throw new Error('Failed to fetch hero banner settings');
    return res.json();
}

// Save hero banner settings
async function saveHeroBannerSettings(formData) {
    const res = await fetch('/api/admin/hero-banner', {
        method: 'POST',
        body: formData,
    });
    if (!res.ok) throw new Error('Failed to save hero banner settings');
    return res.json();
}

// Load hero banner settings into form
async function loadHeroBannerSettings() {
    try {
        const settings = await fetchHeroBannerSettings();
        if (settings) {
            // Content
            document.getElementById('hero-main-heading').value = settings.mainHeading || '';
            document.getElementById('hero-description-line1').value = settings.descriptionLine1 || '';
            document.getElementById('hero-description-line2').value = settings.descriptionLine2 || '';
            document.getElementById('hero-button-text').value = settings.buttonText || '';
            document.getElementById('hero-button-link').value = settings.buttonLink || '';
            
            // Colors
            document.getElementById('hero-text-color').value = settings.textColor || '#ffffff';
            document.getElementById('hero-button-bg-color').value = settings.buttonBgColor || '#ffc107';
            document.getElementById('hero-button-text-color').value = settings.buttonTextColor || '#333333';
            
            // Update preview
            updateHeroBannerPreview();
            
            // Update image preview
            updateHeroImagesPreview(settings.heroBannerImages);
        }
    } catch (err) {
        console.error('Error loading hero banner settings:', err);
    }
}

// Update the preview of the hero banner
function updateHeroBannerPreview() {
    const mainHeading = document.getElementById('hero-main-heading').value || 'Premium Office Furniture Solutions';
    const descriptionLine1 = document.getElementById('hero-description-line1').value || 'Transform your workspace with our premium collection of office furniture';
    const descriptionLine2 = document.getElementById('hero-description-line2').value || 'Discover our premium collection of office furniture designed for modern professionals';
    const buttonText = document.getElementById('hero-button-text').value || 'SHOP NOW';
    const textColor = document.getElementById('hero-text-color').value || '#ffffff';
    const buttonBgColor = document.getElementById('hero-button-bg-color').value || '#ffc107';
    const buttonTextColor = document.getElementById('hero-button-text-color').value || '#333333';
    
    // Update preview content
    const previewHeading = document.getElementById('preview-hero-heading');
    const previewDesc1 = document.getElementById('preview-hero-desc1');
    const previewDesc2 = document.getElementById('preview-hero-desc2');
    const previewButton = document.getElementById('preview-hero-button');
    
    if (previewHeading) previewHeading.textContent = mainHeading;
    if (previewDesc1) previewDesc1.textContent = descriptionLine1;
    if (previewDesc2) previewDesc2.textContent = descriptionLine2;
    if (previewButton) {
        previewButton.textContent = buttonText;
        previewButton.style.backgroundColor = buttonBgColor;
        previewButton.style.color = buttonTextColor;
    }
    
    // Update preview container text color
    const previewContainer = document.getElementById('hero-banner-preview');
    if (previewContainer) {
        previewContainer.style.color = textColor;
    }
}

// Update hero images preview
function updateHeroImagesPreview(imageUrls) {
    const previewContainer = document.getElementById('hero-images-preview');
    const imagesContainer = document.getElementById('hero-images-container');
    const noImagesText = document.getElementById('no-hero-images-text');
    const removeBtn = document.getElementById('remove-hero-images-btn');
    
    if (imageUrls && imageUrls.length > 0) {
        // Show images container
        imagesContainer.style.display = 'block';
        noImagesText.style.display = 'none';
        removeBtn.style.display = 'inline-block';
        
        // Clear and populate images
        imagesContainer.innerHTML = imageUrls.map((url, index) => `
            <div style="position: relative; display: inline-block;">
                <img src="${url}" alt="Hero banner image ${index + 1}" style="width: 150px; height: 100px; object-fit: cover; border-radius: 4px; border: 2px solid #ddd;">
                <span style="position: absolute; top: 5px; right: 5px; background: rgba(0,0,0,0.7); color: white; padding: 2px 6px; border-radius: 10px; font-size: 12px;">${index + 1}</span>
            </div>
        `).join('');
        
        // Update carousel preview
        updateHeroCarouselPreview(imageUrls);
    } else {
        // Hide images container
        imagesContainer.style.display = 'none';
        noImagesText.style.display = 'block';
        removeBtn.style.display = 'none';
        
        // Remove carousel background
        const carouselPreview = document.getElementById('preview-hero-carousel');
        if (carouselPreview) {
            carouselPreview.style.backgroundImage = 'none';
            carouselPreview.style.backgroundColor = '#ffc107';
        }
        
        // Hide carousel dots
        const dotsContainer = document.getElementById('preview-carousel-dots');
        if (dotsContainer) {
            dotsContainer.innerHTML = '';
        }
    }
}

// Update hero carousel preview
function updateHeroCarouselPreview(imageUrls) {
    const carouselPreview = document.getElementById('preview-hero-carousel');
    const dotsContainer = document.getElementById('preview-carousel-dots');
    
    if (!carouselPreview || !dotsContainer) return;
    
    if (imageUrls && imageUrls.length > 0) {
        // Set first image as background
        carouselPreview.style.backgroundImage = `url(${imageUrls[0]})`;
        carouselPreview.style.backgroundColor = 'transparent';
        
        // Create navigation dots
        dotsContainer.innerHTML = imageUrls.map((_, index) => `
            <div class="carousel-dot ${index === 0 ? 'active' : ''}" 
                 onclick="switchCarouselImage(${index})" 
                 style="width: 12px; height: 12px; border-radius: 50%; background: ${index === 0 ? '#fff' : 'rgba(255,255,255,0.5)'}; cursor: pointer; transition: background 0.3s ease;"></div>
        `).join('');
        
        // Start auto-rotation if multiple images
        if (imageUrls.length > 1) {
            startCarouselRotation(imageUrls);
        }
    }
}

// Switch carousel image
function switchCarouselImage(index) {
    const carouselPreview = document.getElementById('preview-hero-carousel');
    const dots = document.querySelectorAll('.carousel-dot');
    const imageUrls = window.currentHeroImages || [];
    
    if (carouselPreview && imageUrls[index]) {
        carouselPreview.style.backgroundImage = `url(${imageUrls[index]})`;
        
        // Update active dot
        dots.forEach((dot, i) => {
            dot.style.background = i === index ? '#fff' : 'rgba(255,255,255,0.5)';
            dot.classList.toggle('active', i === index);
        });
    }
}

// Start carousel rotation
function startCarouselRotation(imageUrls) {
    if (window.carouselInterval) {
        clearInterval(window.carouselInterval);
    }
    
    if (imageUrls.length <= 1) return;
    
    let currentIndex = 0;
    window.currentHeroImages = imageUrls;
    
    window.carouselInterval = setInterval(() => {
        currentIndex = (currentIndex + 1) % imageUrls.length;
        switchCarouselImage(currentIndex);
    }, 3000); // Change every 3 seconds
}

// Handle hero banner form submit
async function handleHeroBannerFormSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    
    const statusDiv = document.getElementById('hero-banner-status-message');
    statusDiv.innerHTML = '<p style="color: #007bff;">Saving hero banner settings...</p>';
    
    try {
        const result = await saveHeroBannerSettings(formData);
        statusDiv.innerHTML = '<p style="color: green; margin-top: 1em;">Hero banner settings saved successfully!</p>';
        
        // Update preview
        updateHeroBannerPreview();
        
        // Update image preview if new image was uploaded
        if (result.heroBannerImages) {
            updateHeroImagesPreview(result.heroBannerImages);
        }
        
        // Auto-hide success message after 3 seconds
        setTimeout(() => {
            statusDiv.innerHTML = '';
        }, 3000);
    } catch (err) {
        statusDiv.innerHTML = '<p style="color: red; margin-top: 1em;">Failed to save hero banner settings.</p>';
    }
}

// Remove hero banner images
async function removeHeroBannerImages() {
    if (!confirm('Are you sure you want to remove the hero banner image?')) return;
    
    try {
        const res = await fetch('/api/admin/hero-banner', {
            method: 'DELETE',
        });
        
        if (res.ok) {
            updateHeroImagesPreview(null);
            document.getElementById('hero-banner-status-message').innerHTML = '<p style="color: green;">Hero banner images removed successfully!</p>';
            
            setTimeout(() => {
                document.getElementById('hero-banner-status-message').innerHTML = '';
            }, 3000);
        }
    } catch (err) {
        document.getElementById('hero-banner-status-message').innerHTML = '<p style="color: red;">Error removing hero banner image.</p>';
    }
}

// --- Header Banner Management ---

// Fetch header banner settings from backend
async function fetchHeaderBannerSettings() {
    const res = await fetch('/api/admin/header-banner');
    if (!res.ok) throw new Error('Failed to fetch header banner settings');
    return res.json();
}

// Save header banner settings
async function saveHeaderBannerSettings(formData) {
    const res = await fetch('/api/admin/header-banner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
    });
    if (!res.ok) throw new Error('Failed to save header banner settings');
    return res.json();
}

// Load header banner settings into form
async function loadHeaderBannerSettings() {
    try {
        const settings = await fetchHeaderBannerSettings();
        if (settings) {
            // Contact Row Colors
            document.getElementById('contact-bg-color').value = settings.contactBgColor || '#f8f9fa';
            document.getElementById('contact-text-color').value = settings.contactTextColor || '#6c757d';
            
            // Main Header Row Colors
            document.getElementById('main-bg-color').value = settings.mainBgColor || '#ffffff';
            document.getElementById('main-text-color').value = settings.mainTextColor || '#333333';
            
            // Navigation Bar Colors
            document.getElementById('nav-bg-color').value = settings.navBgColor || '#343a40';
            document.getElementById('nav-text-color').value = settings.navTextColor || '#ffffff';
            document.getElementById('nav-hover-color').value = settings.navHoverColor || '#007bff';
            
            // Search Bar Colors
            document.getElementById('search-border-color').value = settings.searchBorderColor || '#ffc107';
            document.getElementById('search-btn-color').value = settings.searchBtnColor || '#ffc107';
            
            // Update preview
            updateHeaderBannerPreview();
        }
    } catch (err) {
        console.error('Error loading header banner settings:', err);
    }
}

// Update the preview of the header banner
function updateHeaderBannerPreview() {
    // Contact Row Preview
    const contactBgColor = document.getElementById('contact-bg-color').value || '#f8f9fa';
    const contactTextColor = document.getElementById('contact-text-color').value || '#6c757d';
    
    const previewContactRow = document.getElementById('preview-contact-row');
    if (previewContactRow) {
        previewContactRow.style.backgroundColor = contactBgColor;
        previewContactRow.style.color = contactTextColor;
    }
    
    // Main Header Row Preview
    const mainBgColor = document.getElementById('main-bg-color').value || '#ffffff';
    const mainTextColor = document.getElementById('main-text-color').value || '#333333';
    
    const previewMainRow = document.getElementById('preview-main-row');
    if (previewMainRow) {
        previewMainRow.style.backgroundColor = mainBgColor;
        previewMainRow.style.color = mainTextColor;
    }
    
    // Navigation Row Preview
    const navBgColor = document.getElementById('nav-bg-color').value || '#343a40';
    const navTextColor = document.getElementById('nav-text-color').value || '#ffffff';
    
    const previewNavRow = document.getElementById('preview-nav-row');
    if (previewNavRow) {
        previewNavRow.style.backgroundColor = navBgColor;
        previewNavRow.style.color = navTextColor;
    }
    
    // Search Bar Preview
    const searchBorderColor = document.getElementById('search-border-color').value || '#ffc107';
    const searchBtnColor = document.getElementById('search-btn-color').value || '#ffc107';
    
    const searchBarPreview = document.querySelector('#preview-main-row div[style*="border"]');
    if (searchBarPreview) {
        searchBarPreview.style.borderColor = searchBorderColor;
    }
}

// Handle header banner form submit
async function handleHeaderBannerFormSubmit(e) {
    e.preventDefault();
    const form = e.target;
    
    // Collect form data as an object
    const formData = {
        contactBgColor: form.querySelector('[name="contactBgColor"]').value,
        contactTextColor: form.querySelector('[name="contactTextColor"]').value,
        mainBgColor: form.querySelector('[name="mainBgColor"]').value,
        mainTextColor: form.querySelector('[name="mainTextColor"]').value,
        navBgColor: form.querySelector('[name="navBgColor"]').value,
        navTextColor: form.querySelector('[name="navTextColor"]').value,
        navHoverColor: form.querySelector('[name="navHoverColor"]').value,
        searchBorderColor: form.querySelector('[name="searchBorderColor"]').value,
        searchBtnColor: form.querySelector('[name="searchBtnColor"]').value
    };
    
    const statusDiv = document.getElementById('header-banner-status-message');
    
    try {
        await saveHeaderBannerSettings(formData);
        statusDiv.innerHTML = '<p style="color: green; margin-top: 1em;">Header banner colors saved successfully!</p>';
        
        // Auto-hide success message after 3 seconds
        setTimeout(() => {
            statusDiv.innerHTML = '';
        }, 3000);
    } catch (err) {
        statusDiv.innerHTML = '<p style="color: red; margin-top: 1em;">Failed to save header banner colors.</p>';
    }
}

// --- Auto Messages (FAQs) Management ---
async function fetchAutoMessages() {
	const res = await fetch('/api/admin/auto-messages');
	if (!res.ok) throw new Error('Failed to fetch auto messages');
	return res.json();
}

async function createAutoMessage(payload) {
	const res = await fetch('/api/admin/auto-messages', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
	});
	if (!res.ok) throw new Error('Failed to create auto message');
	return res.json();
}

async function updateAutoMessage(id, payload) {
	const res = await fetch(`/api/admin/auto-messages/${id}`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
	});
	if (!res.ok) throw new Error('Failed to update auto message');
	return res.json();
}

async function deleteAutoMessage(id) {
	const res = await fetch(`/api/admin/auto-messages/${id}`, { method: 'DELETE' });
	if (!res.ok) throw new Error('Failed to delete auto message');
	return res.json();
}

async function renderAutoMessagesList() {
	const container = document.getElementById('auto-messages-list');
	if (!container) return;
	container.innerHTML = 'Loading...';
	try {
		const data = await fetchAutoMessages();
		const items = (data && data.items) || [];
		if (items.length === 0) {
			container.innerHTML = '<p>No automated messages yet.</p>';
			return;
		}
		container.innerHTML = items.map(item => `
			<div class="auto-item" style="border:1px solid #e9ecef; padding:10px; border-radius:6px; margin-bottom:8px;">
				<div style="display:flex; justify-content:space-between; align-items:center;">
					<div>
						<strong>${item.Question}</strong>
						<div style="color:#666; font-size:0.9em;">${item.Answer}</div>
						<div style="color:#999; font-size:0.85em;">Keywords: ${item.Keywords || '-'}</div>
						<div style="color:${item.IsActive ? '#28a745' : '#dc3545'}; font-weight:600;">${item.IsActive ? 'Active' : 'Inactive'}</div>
					</div>
					<div>
						<button onclick="editAutoMessage(${item.ID})" style="margin-right:6px;">Edit</button>
						<button onclick="removeAutoMessage(${item.ID})" style="background:#dc3545; color:white; border:none; padding:6px 10px; border-radius:4px; cursor:pointer;">Delete</button>
					</div>
				</div>
			</div>
		`).join('');
	} catch (err) {
		container.innerHTML = '<p style="color:red">Error loading automated messages.</p>';
	}
}

window.editAutoMessage = function(id) {
	const row = document.querySelector(`#auto-messages-list .auto-item button[onclick="editAutoMessage(${id})"]`).closest('.auto-item');
	const q = row.querySelector('strong').textContent;
	const a = row.querySelector('div div').textContent;
	const k = (row.querySelector('div div:nth-child(3)')?.textContent || '').replace('Keywords: ', '') || '';
	const activeText = row.querySelector('div div:nth-child(4)').textContent;
	const isActive = activeText.includes('Active');
	
	document.getElementById('auto-id').value = id;
	document.getElementById('auto-question').value = q;
	document.getElementById('auto-answer').value = a;
	document.getElementById('auto-keywords').value = k;
	document.getElementById('auto-active').checked = isActive;
};

window.removeAutoMessage = async function(id) {
	if (!confirm('Delete this automated message?')) return;
	try {
		await deleteAutoMessage(id);
		renderAutoMessagesList();
	} catch (err) {
		alert('Failed to delete.');
	}
};

async function handleAutoMessagesFormSubmit(e) {
	e.preventDefault();
	const id = document.getElementById('auto-id').value;
	const payload = {
		question: document.getElementById('auto-question').value,
		answer: document.getElementById('auto-answer').value,
		keywords: document.getElementById('auto-keywords').value,
		isActive: document.getElementById('auto-active').checked
	};
	const status = document.getElementById('auto-messages-status');
	status.textContent = 'Saving...';
	try {
		if (id) {
			await updateAutoMessage(parseInt(id), payload);
		} else {
			await createAutoMessage(payload);
		}
		status.textContent = 'Saved!';
		setTimeout(() => status.textContent = '', 1500);
		document.getElementById('auto-messages-form').reset();
		document.getElementById('auto-id').value = '';
		renderAutoMessagesList();
	} catch (err) {
		status.textContent = 'Failed to save.';
	}
}

// Hook into DOMContentLoaded
(function(){
	document.addEventListener('DOMContentLoaded', function(){
		const autoForm = document.getElementById('auto-messages-form');
		const autoReset = document.getElementById('auto-reset');
		if (autoForm) {
			autoForm.addEventListener('submit', handleAutoMessagesFormSubmit);
			renderAutoMessagesList();
		}
		if (autoReset) {
			autoReset.addEventListener('click', () => {
				document.getElementById('auto-messages-form').reset();
				document.getElementById('auto-id').value = '';
			});
		}
	});
})();

// --- Terms and Conditions Management ---

// Fetch terms and conditions from backend
async function fetchTermsAndConditions() {
    const res = await fetch('/api/admin/terms');
    if (!res.ok) throw new Error('Failed to fetch terms and conditions');
    return res.json();
}

// Save terms and conditions
async function saveTermsAndConditions(formData) {
    const res = await fetch('/api/admin/terms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
    });
    
    if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || errorData.details || `HTTP ${res.status}: Failed to save terms and conditions`);
    }
    
    return res.json();
}

// Load terms and conditions into form
async function loadTermsAndConditions() {
    try {
        const terms = await fetchTermsAndConditions();
        if (terms) {
            // Sign-up terms
            document.getElementById('signup-terms-title').value = terms.signupTermsTitle || '';
            document.getElementById('signup-terms-content').value = terms.signupTermsContent || '';
            document.getElementById('signup-terms-checkbox-text').value = terms.signupTermsCheckboxText || '';
            
            // Checkout terms
            document.getElementById('checkout-terms-title').value = terms.checkoutTermsTitle || '';
            document.getElementById('checkout-terms-content').value = terms.checkoutTermsContent || '';
            document.getElementById('checkout-terms-checkbox-text').value = terms.checkoutTermsCheckboxText || '';
            
            // General settings
            document.getElementById('terms-last-updated').value = terms.termsLastUpdated || '';
            document.getElementById('terms-version').value = terms.termsVersion || '';
            document.getElementById('terms-require-agreement').checked = terms.requireAgreement || false;
        }
    } catch (err) {
        console.error('Error loading terms and conditions:', err);
    }
}

// Handle terms and conditions form submit
async function handleTermsFormSubmit(e) {
    e.preventDefault();
    const form = e.target;
    
    // Collect form data as an object
    const formData = {
        signupTermsTitle: form.querySelector('[name="signupTermsTitle"]').value,
        signupTermsContent: form.querySelector('[name="signupTermsContent"]').value,
        signupTermsCheckboxText: form.querySelector('[name="signupTermsCheckboxText"]').value,
        checkoutTermsTitle: form.querySelector('[name="checkoutTermsTitle"]').value,
        checkoutTermsContent: form.querySelector('[name="checkoutTermsContent"]').value,
        checkoutTermsCheckboxText: form.querySelector('[name="checkoutTermsCheckboxText"]').value,
        termsLastUpdated: form.querySelector('[name="termsLastUpdated"]').value,
        termsVersion: form.querySelector('[name="termsVersion"]').value,
        requireAgreement: form.querySelector('[name="requireAgreement"]').checked
    };
    
    const statusDiv = document.getElementById('terms-status-message');
    statusDiv.innerHTML = '<p style="color: #007bff;">Saving terms and conditions...</p>';
    
    try {
        const result = await saveTermsAndConditions(formData);
        statusDiv.innerHTML = '<p style="color: green; margin-top: 1em;">Terms and conditions saved successfully!</p>';
        
        // Reload the terms to reflect the changes
        await loadTermsAndConditions();
        
        // Auto-hide success message after 3 seconds
        setTimeout(() => {
            statusDiv.innerHTML = '';
        }, 3000);
    } catch (err) {
        console.error('Error saving terms:', err);
        statusDiv.innerHTML = '<p style="color: red; margin-top: 1em;">Failed to save terms and conditions: ' + (err.message || 'Unknown error') + '</p>';
    }
}

// --- Initialization for All Tabs ---
document.addEventListener('DOMContentLoaded', function() {
    // Testimonials
    const testimonialForm = document.getElementById('admin-testimonial-form');
    if (testimonialForm) {
        testimonialForm.addEventListener('submit', handleTestimonialFormSubmit);
        renderTestimonialsAdmin();
    }
    
    // Testimonials Design
    const testimonialsDesignForm = document.getElementById('testimonials-design-form');
    if (testimonialsDesignForm) {
        testimonialsDesignForm.addEventListener('submit', handleTestimonialsDesignFormSubmit);
        loadTestimonialsDesignSettings();
        
        // Add real-time preview updates for testimonials design
        const designInputs = [
            'testimonials-theme', 'testimonials-layout', 'testimonials-per-row', 'testimonials-animation',
            'testimonials-bg-color', 'testimonials-text-color', 'testimonials-accent-color', 'testimonials-border-radius',
            'testimonials-show-rating', 'testimonials-show-image', 'testimonials-show-title', 'testimonials-text-align'
        ];
        designInputs.forEach(inputId => {
            const input = document.getElementById(inputId);
            if (input) {
                if (input.type === 'checkbox') {
                    input.addEventListener('change', updateTestimonialsPreview);
                } else {
                    input.addEventListener('input', updateTestimonialsPreview);
                }
            }
        });
    }
    
    // Header Offer Bar
    const headerOfferForm = document.getElementById('header-offer-form');
    if (headerOfferForm) {
        headerOfferForm.addEventListener('submit', handleHeaderOfferFormSubmit);
        loadHeaderOfferBarSettings();
        
        // Add real-time preview updates
        const previewInputs = ['header-offer-text', 'header-offer-button-text', 'header-offer-background-color', 'header-offer-text-color'];
        previewInputs.forEach(inputId => {
            const input = document.getElementById(inputId);
            if (input) {
                input.addEventListener('input', updateHeaderOfferPreview);
            }
        });
    }
    
    // Hero Banner
    const heroBannerForm = document.getElementById('hero-banner-form');
    if (heroBannerForm) {
        heroBannerForm.addEventListener('submit', handleHeroBannerFormSubmit);
        loadHeroBannerSettings();
        
        // Add real-time preview updates for hero banner
        const heroInputs = [
            'hero-main-heading', 'hero-description-line1', 'hero-description-line2',
            'hero-button-text', 'hero-button-link', 'hero-text-color',
            'hero-button-bg-color', 'hero-button-text-color'
        ];
        heroInputs.forEach(inputId => {
            const input = document.getElementById(inputId);
            if (input) {
                input.addEventListener('input', updateHeroBannerPreview);
            }
        });
    }
    
    // Header Banner
    const headerBannerForm = document.getElementById('header-banner-form');
    if (headerBannerForm) {
        headerBannerForm.addEventListener('submit', handleHeaderBannerFormSubmit);
        loadHeaderBannerSettings();
        
        // Add real-time preview updates for banner colors
        const bannerColorInputs = [
            'contact-bg-color', 'contact-text-color',
            'main-bg-color', 'main-text-color',
            'nav-bg-color', 'nav-text-color', 'nav-hover-color',
            'search-border-color', 'search-btn-color'
        ];
        bannerColorInputs.forEach(inputId => {
            const input = document.getElementById(inputId);
            if (input) {
                input.addEventListener('input', updateHeaderBannerPreview);
            }
        });
    }
    
    // Gallery
    const galleryForm = document.getElementById('gallery-form');
    if (galleryForm) {
        galleryForm.addEventListener('submit', handleGalleryFormSubmit);
        renderGalleryAdmin();
        setupThumbnailPreview(); // Initialize thumbnail preview
    }
    
    // About Us
    const aboutForm = document.getElementById('about-form');
    if (aboutForm) {
        aboutForm.addEventListener('submit', handleAboutUsFormSubmit);
        loadAboutUsContent();
    }
    
    // Terms and Conditions
    const termsForm = document.getElementById('terms-form');
    if (termsForm) {
        termsForm.addEventListener('submit', handleTermsFormSubmit);
        loadTermsAndConditions();
    }
}); 