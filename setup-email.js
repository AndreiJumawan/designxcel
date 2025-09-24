// Email Setup Helper Script
const fs = require('fs');
const path = require('path');

console.log('🔧 Design Excellence Contact Form - Email Setup Helper');
console.log('=====================================================\n');

console.log('To fix the email sending issue, you need to:');
console.log('1. Enable 2-Factor Authentication on your Gmail account');
console.log('2. Generate a Gmail App Password');
console.log('3. Create a .env file with the credentials\n');

console.log('Step-by-step instructions:');
console.log('1. Go to: https://myaccount.google.com/apppasswords');
console.log('2. Select "Mail" and "Other (Custom name)"');
console.log('3. Enter "Design Excellence Contact Form"');
console.log('4. Copy the 16-character password (like: abcd efgh ijkl mnop)');
console.log('5. Create a .env file in the backend directory with:');
console.log('   EMAIL_USER=design.xcel01@gmail.com');
console.log('   EMAIL_PASS=your-16-character-app-password\n');

// Check if .env file exists
const envPath = path.join(__dirname, 'backend', '.env');
if (fs.existsSync(envPath)) {
    console.log('✅ .env file already exists in backend directory');
    console.log('📝 Please update it with your Gmail App Password\n');
} else {
    console.log('❌ .env file not found in backend directory');
    console.log('📝 Creating template .env file...\n');
    
    const envContent = `# Email Configuration for Contact Form
EMAIL_USER=design.xcel01@gmail.com
EMAIL_PASS=your-16-character-app-password-here

# Instructions:
# 1. Replace 'your-16-character-app-password-here' with your actual Gmail App Password
# 2. Get App Password from: https://myaccount.google.com/apppasswords
# 3. Make sure 2-factor authentication is enabled on your Gmail account
`;
    
    try {
        fs.writeFileSync(envPath, envContent);
        console.log('✅ Created .env file template in backend directory');
        console.log('📝 Please edit it with your Gmail App Password\n');
    } catch (error) {
        console.log('❌ Could not create .env file:', error.message);
        console.log('📝 Please create it manually with the content above\n');
    }
}

console.log('🧪 After setting up the .env file:');
console.log('1. Restart your backend server');
console.log('2. Test email: http://localhost:5000/api/test-email');
console.log('3. Check design.xcel01@gmail.com for the test email');
console.log('4. Test contact form: Open test-contact-form.html in browser\n');

console.log('📧 Current Status:');
console.log('- Contact form validation: ✅ Working');
console.log('- Database storage: ✅ Working');
console.log('- Email sending: ❌ Needs Gmail App Password setup');
