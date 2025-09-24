// public/js/Employee/Admin/AdminManageUsers.js

document.addEventListener('DOMContentLoaded', function() {
    fetchEmployeeAccounts();
    fetchCustomerAccounts();

    async function fetchEmployeeAccounts() {
        try {
            const response = await fetch('/Employee/Admin/Users/EmployeesData'); // New API endpoint
            const data = await response.json();

            if (data.success) {
                displayEmployeeAccounts(data.employees);
            } else {
                console.error('Error fetching employee accounts:', data.message);
                // Optionally display a general error message on the page
            }
        } catch (error) {
            console.error('Network or parsing error:', error);
            // Optionally display a network error message
        }
    }

    function displayEmployeeAccounts(employees) {
        const tableBody = document.querySelector('#employeeAccountsTable tbody');
        const noEmployeeAccountsMessage = document.getElementById('noEmployeeAccounts');
        tableBody.innerHTML = ''; // Clear existing rows

        // Filter out admin users just in case
        const filteredEmployees = employees.filter(employee => employee.RoleName !== 'Admin');

        if (filteredEmployees.length === 0) {
            noEmployeeAccountsMessage.style.display = 'block';
            return;
        }

        noEmployeeAccountsMessage.style.display = 'none';
        filteredEmployees.forEach(employee => {
            const row = tableBody.insertRow();
            const statusText = employee.IsActive ? 'Active' : 'Inactive';

            row.innerHTML = `
                <td>${employee.UserID}</td>
                <td>${employee.Username}</td>
                <td>${employee.FullName}</td>
                <td>${employee.Email}</td>
                <td>${employee.RoleName}</td>
                <td>${statusText}</td>
                <td>${new Date(employee.CreatedAt).toLocaleDateString()}</td>
                <td>
                    <button class="edit-user-btn"
                        data-userid="${employee.UserID}"
                        data-username="${employee.Username}"
                        data-fullname="${employee.FullName}"
                        data-email="${employee.Email}"
                        data-roleid="${employee.RoleID}"
                        data-isactive="${employee.IsActive ? 1 : 0}"
                        title="Edit"
                    >
                        <svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' fill='none' viewBox='0 0 24 24' stroke='currentColor'><path stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M12 20h9'/><path stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M16.5 3.5a2.121 2.121 0 113 3L7 19.5 3 21l1.5-4L16.5 3.5z'/></svg>
                    </button>
                    <button class="access-btn" onclick="showAccessModal(${employee.UserID})">Access</button>
                </td>
            `;
        });
    }

    // Function to handle permission button clicks
    function setPermission(page, permission, userId) {
        console.log(`Setting ${permission} permission for ${page} for user ${userId}`);
        // Here you would typically make an API call to save the permission
        // For now, we'll just show a success message
        alert(`Permission set: ${permission} for ${page} - User ID: ${userId}`);
        
        // Close the dropdown after setting permission
        document.querySelectorAll('.access-dropdown-content').forEach(dd => {
            dd.style.display = 'none';
        });
    }

    async function fetchCustomerAccounts() {
        try {
            const response = await fetch('/Employee/Admin/Users/CustomersData'); // New API endpoint
            const data = await response.json();

            if (data.success) {
                displayCustomerAccounts(data.customers);
            } else {
                console.error('Error fetching customer accounts:', data.message);
                // Optionally display a general error message on the page
            }
        } catch (error) {
            console.error('Network or parsing error:', error);
            // Optionally display a network error message
        }
    }

    function displayCustomerAccounts(customers) {
        const tableBody = document.querySelector('#customerAccountsTable tbody');
        const noCustomerAccountsMessage = document.getElementById('noCustomerAccounts');
        tableBody.innerHTML = ''; // Clear existing rows

        if (customers.length === 0) {
            noCustomerAccountsMessage.style.display = 'block';
            return;
        }

        noCustomerAccountsMessage.style.display = 'none';
        customers.forEach(customer => {
            const row = tableBody.insertRow();
            const statusText = customer.IsActive ? 'Active' : 'Inactive';

            row.innerHTML = `
                <td>${customer.CustomerID}</td>
                <td>${customer.FullName}</td>
                <td>${customer.Email}</td>
                <td>${customer.PhoneNumber || 'N/A'}</td>
                <td>${statusText}</td>
                <td>${new Date(customer.CreatedAt).toLocaleDateString()}</td>
                <td>
                    <button class="view-customer-btn" 
                        data-customerid="${customer.CustomerID}"
                        title="View Details">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                    </button>
                    <button class="edit-user-btn" 
                        data-customerid="${customer.CustomerID}"
                        data-fullname="${customer.FullName}"
                        data-email="${customer.Email}"
                        data-phonenumber="${customer.PhoneNumber || ''}"
                        data-isactive="${customer.IsActive ? 1 : 0}"
                        title="Edit">
                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 20h9"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16.5 3.5a2.121 2.121 0 113 3L7 19.5 3 21l1.5-4L16.5 3.5z"/></svg>
                    </button>
                </td>
            `;
        });
    }

    // Modal logic for editing user and customer
    // Use event delegation for dynamically loaded buttons

    document.addEventListener('click', function(e) {
        // Handle employee user edit
        if (e.target.classList.contains('edit-user-btn') && e.target.closest('#employeeAccountsTable, #adminAccountsTable')) {
            const btn = e.target;
            document.getElementById('editUserID').value = btn.getAttribute('data-userid');
            document.getElementById('editUsername').value = btn.getAttribute('data-username');
            document.getElementById('editFullName').value = btn.getAttribute('data-fullname');
            document.getElementById('editEmail').value = btn.getAttribute('data-email');
            // Set the role dropdown to the user's current role
            const roleSelect = document.getElementById('editRole');
            const roleId = btn.getAttribute('data-roleid');
            if (roleSelect) {
                roleSelect.value = roleId;
            }
            document.getElementById('editIsActive').value = btn.getAttribute('data-isactive');
            // Hide or disable role dropdown if admin
            const roleName = btn.closest('tr').querySelector('td:nth-child(5)').textContent.trim();
            if (roleName === 'Admin') {
                roleSelect.value = '5';
                roleSelect.disabled = true;
                roleSelect.style.display = 'none';
                if (!document.getElementById('adminRoleStatic')) {
                    const staticInput = document.createElement('input');
                    staticInput.type = 'text';
                    staticInput.id = 'adminRoleStatic';
                    staticInput.value = 'Admin';
                    staticInput.readOnly = true;
                    staticInput.style.background = '#eee';
                    staticInput.style.marginBottom = '12px';
                    roleSelect.parentNode.insertBefore(staticInput, roleSelect);
                }
            } else {
                roleSelect.disabled = false;
                roleSelect.style.display = '';
                const staticInput = document.getElementById('adminRoleStatic');
                if (staticInput) staticInput.remove();
            }
            document.getElementById('editUserModal').style.display = 'block';
        }
        
        // Handle customer edit
        else if (e.target.classList.contains('edit-user-btn') && e.target.closest('#customerAccountsTable')) {
            const btn = e.target;
            document.getElementById('editCustomerID').value = btn.getAttribute('data-customerid');
            document.getElementById('editCustomerFullName').value = btn.getAttribute('data-fullname');
            document.getElementById('editCustomerEmail').value = btn.getAttribute('data-email');
            document.getElementById('editCustomerPhone').value = btn.getAttribute('data-phonenumber');
            document.getElementById('editCustomerIsActive').value = btn.getAttribute('data-isactive');
            document.getElementById('editCustomerModal').style.display = 'block';
        }
        
        // Handle customer view
        else if (e.target.classList.contains('view-customer-btn')) {
            const customerId = e.target.getAttribute('data-customerid');
            showCustomerDetails(customerId);
        }
    });

    // Employee modal event handlers
    document.getElementById('closeEditUserModal').onclick = function() {
        document.getElementById('editUserModal').style.display = 'none';
    };
    document.getElementById('cancelEditUser').onclick = function() {
        document.getElementById('editUserModal').style.display = 'none';
    };

    // Customer modal event handlers
    document.getElementById('closeEditCustomerModal').onclick = function() {
        document.getElementById('editCustomerModal').style.display = 'none';
    };
    document.getElementById('cancelEditCustomer').onclick = function() {
        document.getElementById('editCustomerModal').style.display = 'none';
    };
    document.getElementById('closeViewCustomerModal').onclick = function() {
        document.getElementById('viewCustomerModal').style.display = 'none';
    };

    // Customer edit form submission
    document.getElementById('editCustomerForm').addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const formData = new FormData(this);
        const customerData = {
            customerId: formData.get('customerId'),
            fullName: formData.get('fullName'),
            email: formData.get('email'),
            phoneNumber: formData.get('phoneNumber'),
            isActive: formData.get('isActive')
        };

        console.log('Customer Edit Form Data:', customerData);

        try {
            const response = await fetch('/Employee/Admin/Users/CustomerEdit', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(customerData)
            });

            const result = await response.json();
            
            if (result.success) {
                document.getElementById('editCustomerModal').style.display = 'none';
                showCustomPopup('Customer updated successfully!');
                // Refresh the customer table
                fetchCustomerAccounts();
            } else {
                alert('Failed to update customer: ' + result.message);
            }
        } catch (error) {
            console.error('Error updating customer:', error);
            alert('An error occurred while updating the customer.');
        }
    });

    // Modal close on outside click
    window.onclick = function(event) {
        if (event.target == document.getElementById('editUserModal')) {
            document.getElementById('editUserModal').style.display = 'none';
        }
        if (event.target == document.getElementById('editCustomerModal')) {
            document.getElementById('editCustomerModal').style.display = 'none';
        }
        if (event.target == document.getElementById('viewCustomerModal')) {
            document.getElementById('viewCustomerModal').style.display = 'none';
        }
    };

    // Show popup if success message is present in a flash message or query param
    if (window.location.search.includes('success=1') || document.body.innerHTML.includes('User updated successfully')) {
        showCustomPopup('User details updated successfully!');
    }
});

// Function to show customer details
async function showCustomerDetails(customerId) {
    try {
        const response = await fetch(`/Employee/Admin/Users/CustomerDetails/${customerId}`);
        const data = await response.json();

        if (data.success) {
            const customer = data.customer;
            const addresses = data.addresses;
            
            let addressesHtml = '';
            if (addresses && addresses.length > 0) {
                addresses.forEach(address => {
                    const isDefault = address.IsDefault ? 'default' : '';
                    const defaultLabel = address.IsDefault ? ' (Default)' : '';
                    
                    addressesHtml += `
                        <div class="address-card ${isDefault}">
                            <div class="address-label ${isDefault}">${address.Label}${defaultLabel}</div>
                            <p><strong>Address:</strong> ${address.HouseNumber} ${address.Street}, ${address.Barangay}, ${address.City}, ${address.Province}, ${address.Region} ${address.PostalCode}, ${address.Country}</p>
                            <p><strong>Created:</strong> ${new Date(address.CreatedAt).toLocaleDateString()}</p>
                        </div>
                    `;
                });
            } else {
                addressesHtml = '<p>No addresses found for this customer.</p>';
            }

            const customerDetailsHtml = `
                <div class="customer-details-section">
                    <h4>Customer Information</h4>
                    <p><strong>Customer ID:</strong> ${customer.CustomerID}</p>
                    <p><strong>Full Name:</strong> ${customer.FullName}</p>
                    <p><strong>Email:</strong> ${customer.Email}</p>
                    <p><strong>Phone Number:</strong> ${customer.PhoneNumber || 'N/A'}</p>
                    <p><strong>Status:</strong> ${customer.IsActive ? 'Active' : 'Inactive'}</p>
                    <p><strong>Created:</strong> ${new Date(customer.CreatedAt).toLocaleDateString()}</p>
                </div>
                <div class="customer-details-section">
                    <h4>Addresses (${addresses.length})</h4>
                    ${addressesHtml}
                </div>
            `;

            document.getElementById('customerDetailsContent').innerHTML = customerDetailsHtml;
            document.getElementById('viewCustomerModal').style.display = 'block';
        } else {
            alert('Failed to fetch customer details: ' + data.message);
        }
    } catch (error) {
        console.error('Error fetching customer details:', error);
        alert('An error occurred while fetching customer details.');
    }
}

function showCustomPopup(message) {
    const popup = document.getElementById('customPopup');
    const popupMessage = popup.querySelector('.custom-popup-message');
    const popupIcon = popup.querySelector('.custom-popup-icon');
    popupMessage.textContent = message;
    popupIcon.textContent = '✓';
    popup.className = 'custom-popup';
    popup.style.display = 'block';
    setTimeout(() => {
        popup.classList.add('hide');
        setTimeout(() => {
            popup.style.display = 'none';
            popup.classList.remove('hide');
        }, 500);
    }, 3000);
} 