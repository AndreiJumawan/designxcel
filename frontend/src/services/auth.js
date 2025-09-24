import apiClient from './apiClient';

export const authService = {
    async login(email, password) {
        const response = await apiClient.post('/api/auth/customer/login', { email, password });
        return response;
    },

    async register(userData) {
        // Call backend registration endpoint
        const response = await apiClient.post('/api/auth/customer/register', userData);
        return response;
    },

    async getProfile() {
        // Mock profile data
        return {
            success: true,
            data: {
                id: 1,
                name: 'Demo User',
                email: 'demo@example.com',
                phone: '(555) 123-4567',
                address: '123 Demo Street, Demo City, DC 12345'
            }
        };
    },

    async updateProfile(profileData) {
        // Mock profile update (always succeeds)
        return {
            success: true,
            data: {
                ...profileData,
                id: 1
            }
        };
    }
};
