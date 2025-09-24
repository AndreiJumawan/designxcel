# Gmail Setup Guide for Contact Form

## The Problem

The contact form is working (storing data in database) but emails are not being sent due to Gmail authentication issues.

## Solution: Gmail App Password Setup

### Step 1: Enable 2-Factor Authentication

1. Go to your Google Account: https://myaccount.google.com/
2. Click on "Security" in the left sidebar
3. Under "Signing in to Google", click "2-Step Verification"
4. Follow the prompts to enable 2-factor authentication

### Step 2: Generate App Password

1. Go to App Passwords: https://myaccount.google.com/apppasswords
2. You might need to sign in again
3. Select "Mail" from the dropdown
4. Select "Other (Custom name)" and enter "Design Excellence Contact Form"
5. Click "Generate"
6. **COPY THE 16-CHARACTER PASSWORD** (it looks like: abcd efgh ijkl mnop)

### Step 3: Create Environment File

1. In the `backend` directory, create a file named `.env`
2. Add this content:

```
EMAIL_USER=design.xcel01@gmail.com
EMAIL_PASS=your-16-character-app-password-here
```

3. Replace `your-16-character-app-password-here` with the password from Step 2

### Step 4: Test Email Configuration

1. Restart your backend server
2. Use the test endpoint: `http://localhost:5000/api/test-email`
3. Check if email is received at design.xcel01@gmail.com

## Alternative: Use a Different Email Service

If Gmail doesn't work, you can use other services:

### Option 1: SendGrid (Recommended)

1. Sign up at https://sendgrid.com/
2. Get API key
3. Update the email configuration in routes.js

### Option 2: Mailgun

1. Sign up at https://www.mailgun.com/
2. Get API key and domain
3. Update the email configuration

## Current Status

- ✅ Contact form validation working
- ✅ Database storage working
- ❌ Email sending failing (needs Gmail App Password)
- ✅ Form submission successful

## Test the Form

1. Open `test-contact-form.html` in your browser
2. Fill out the form
3. Submit - you should see success message
4. Check database for stored submission
5. Check email after setting up App Password
