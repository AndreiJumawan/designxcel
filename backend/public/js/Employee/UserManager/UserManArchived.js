document.addEventListener('DOMContentLoaded', function() {
    // Reactivate confirmation logic
    let reactivateForm = null;
    let reactivateType = null;
    
    document.querySelectorAll('.reactivate-btn').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            reactivateForm = btn.closest('form');
            reactivateType = btn.closest('form').action.includes('Product') ? 'product' : 'material';
            document.getElementById('reactivateConfirmText').textContent = `Are you sure you want to reactivate this ${reactivateType}?`;
            document.getElementById('reactivateConfirmModal').style.display = 'flex';
        });
    });
    
    document.getElementById('cancelReactivateBtn').onclick = function() {
        document.getElementById('reactivateConfirmModal').style.display = 'none';
        reactivateForm = null;
    };
    
    document.getElementById('confirmReactivateBtn').onclick = function() {
        if (reactivateForm) {
            reactivateForm.submit();
        }
        document.getElementById('reactivateConfirmModal').style.display = 'none';
    };
    
    function showSuccessPopup(message) {
        const popup = document.getElementById('successPopup');
        document.getElementById('successPopupMsg').textContent = message;
        popup.style.display = 'block';
        setTimeout(() => {
            popup.style.display = 'none';
        }, 2500);
    }
    
    if (window.location.search.includes('reactivated=1')) {
        showSuccessPopup('Item reactivated successfully!');
    }
});
