// UserManager.js - User Manager Dashboard functionality

document.addEventListener('DOMContentLoaded', function() {
    // Initialize dashboard
    loadDashboardMetrics();
    loadAlerts();
    loadRecentLogs();
});

// Load dashboard metrics
async function loadDashboardMetrics() {
    try {
        const [usersRes, productsRes, materialsRes, logsRes] = await Promise.all([
            fetch('/api/user-count'),
            fetch('/api/product-count'),
            fetch('/api/material-count'),
            fetch('/api/recent-logs-count')
        ]);
        
        const usersData = await usersRes.json();
        const productsData = await productsRes.json();
        const materialsData = await materialsRes.json();
        const logsData = await logsRes.json();
        
        document.getElementById('totalUsers').textContent = usersData.count || 0;
        document.getElementById('totalProducts').textContent = productsData.count || 0;
        document.getElementById('totalMaterials').textContent = materialsData.count || 0;
        document.getElementById('recentLogs').textContent = logsData.count || 0;
    } catch (error) {
        console.error('Error loading metrics:', error);
    }
}

// Load recent logs
async function loadRecentLogs() {
    try {
        const res = await fetch('/api/recent-logs');
        const data = await res.json();
        const logsContainer = document.getElementById('recentLogsContainer');
        
        if (data.success && data.logs && data.logs.length > 0) {
            let logsHTML = '';
            data.logs.forEach(log => {
                logsHTML += `
                    <div class="log-item">
                        <div class="log-info">
                            <div class="log-action">${log.Action} - ${log.TableAffected}</div>
                            <div class="log-user">by ${log.FullName} (${log.RoleName})</div>
                        </div>
                        <div class="log-time">${new Date(log.Timestamp).toLocaleString()}</div>
                    </div>
                `;
            });
            logsContainer.innerHTML = logsHTML;
        } else {
            logsContainer.innerHTML = '<div class="no-logs">No recent activity</div>';
        }
    } catch (error) {
        console.error('Error loading logs:', error);
        document.getElementById('recentLogsContainer').innerHTML = '<div class="no-logs">Error loading logs</div>';
    }
}

// Load alerts
async function loadAlerts() {
    try {
        const res = await fetch('/Employee/UserManager/UserManAlerts/Data');
        const data = await res.json();
        const alertsContainer = document.getElementById('alertsContainer');
        
        if (data.success && (data.products?.length > 0 || data.rawMaterials?.length > 0)) {
            let alertsHTML = '';
            // Add product alerts
            if (data.products && data.products.length > 0) {
                data.products.forEach(product => {
                    const isCritical = product.StockQuantity === 0;
                    alertsHTML += `
                        <div class="alert-item ${isCritical ? 'critical' : 'warning'}">
                            <div class="alert-title">${isCritical ? 'Out of Stock' : 'Low Stock'}: ${product.Name}</div>
                            <div class="alert-description">Product ID: ${product.ProductID} | Current Stock: ${product.StockQuantity}</div>
                        </div>
                    `;
                });
            }
            // Add raw material alerts
            if (data.rawMaterials && data.rawMaterials.length > 0) {
                data.rawMaterials.forEach(material => {
                    const isCritical = material.QuantityAvailable === 0;
                    alertsHTML += `
                        <div class="alert-item ${isCritical ? 'critical' : 'warning'}">
                            <div class="alert-title">${isCritical ? 'Out of Stock' : 'Low Stock'}: ${material.Name}</div>
                            <div class="alert-description">Material ID: ${material.MaterialID} | Available: ${material.QuantityAvailable} ${material.Unit}</div>
                        </div>
                    `;
                });
            }
            alertsContainer.innerHTML = alertsHTML;
        } else {
            alertsContainer.innerHTML = '<div class="no-alerts">No priority alerts at this time</div>';
        }
    } catch (error) {
        console.error('Error loading alerts:', error);
        document.getElementById('alertsContainer').innerHTML = '<div class="no-alerts">Error loading alerts</div>';
    }
}

// Global logout handler
window.handleLogout = function(event) {
    event.preventDefault();
    const logoutConfirmModal = document.getElementById('logoutConfirmModal');
    if (logoutConfirmModal) {
        logoutConfirmModal.classList.add('show');
    }
};

// Logout confirmation handlers
document.addEventListener('DOMContentLoaded', function() {
    const confirmLogoutBtn = document.getElementById('confirmLogoutBtn');
    const cancelLogoutBtn = document.getElementById('cancelLogoutBtn');
    const logoutConfirmModal = document.getElementById('logoutConfirmModal');
    
    if (confirmLogoutBtn) {
        confirmLogoutBtn.addEventListener('click', function() {
            window.location.href = '/logout';
        });
    }
    
    if (cancelLogoutBtn) {
        cancelLogoutBtn.addEventListener('click', function() {
            if (logoutConfirmModal) {
                logoutConfirmModal.classList.remove('show');
            }
        });
    }
    
    // Close logout modal when clicking outside
    if (logoutConfirmModal) {
        logoutConfirmModal.addEventListener('click', function(e) {
            if (e.target === this) {
                this.classList.remove('show');
            }
        });
    }
});
