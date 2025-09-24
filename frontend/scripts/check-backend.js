#!/usr/bin/env node

// Backend Connectivity Check Script
// This script checks if the backend API is accessible before starting the frontend

const axios = require('axios');
const chalk = require('chalk');

// Configuration
const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';
const TIMEOUT = 5000; // 5 seconds
const MAX_RETRIES = 3;

// Colors for console output
const colors = {
  success: chalk.green,
  error: chalk.red,
  warning: chalk.yellow,
  info: chalk.blue,
  bold: chalk.bold
};

// Check backend health
async function checkBackendHealth(retryCount = 0) {
  try {
    console.log(colors.info(`🔍 Checking backend connectivity (${API_URL})...`));
    
    const response = await axios.get(`${API_URL}/health`, {
      timeout: TIMEOUT,
      headers: {
        'Accept': 'application/json'
      }
    });

    if (response.status === 200 && response.data.status === 'OK') {
      console.log(colors.success('✅ Backend is healthy and accessible'));
      console.log(colors.info(`   Server time: ${response.data.timestamp}`));
      console.log(colors.info(`   Environment: ${response.data.environment || 'unknown'}`));
      return true;
    } else {
      throw new Error(`Unexpected response: ${response.status}`);
    }
  } catch (error) {
    if (retryCount < MAX_RETRIES) {
      console.log(colors.warning(`⚠️  Backend check failed (attempt ${retryCount + 1}/${MAX_RETRIES + 1})`));
      console.log(colors.warning(`   Error: ${error.message}`));
      console.log(colors.info(`   Retrying in 2 seconds...`));
      
      await new Promise(resolve => setTimeout(resolve, 2000));
      return checkBackendHealth(retryCount + 1);
    } else {
      console.log(colors.error('❌ Backend is not accessible'));
      console.log(colors.error(`   Error: ${error.message}`));
      
      if (error.code === 'ECONNREFUSED') {
        console.log(colors.warning('\n💡 Possible solutions:'));
        console.log(colors.warning('   1. Make sure the backend server is running'));
        console.log(colors.warning('   2. Check if the backend is running on the correct port'));
        console.log(colors.warning('   3. Verify the REACT_APP_API_URL environment variable'));
        console.log(colors.warning(`   4. Current API URL: ${API_URL}`));
      }
      
      return false;
    }
  }
}

// Check API endpoints
async function checkApiEndpoints() {
  const endpoints = [
    '/api/products',
    '/api/auth',
    '/api/inventory'
  ];

  console.log(colors.info('\n🔍 Checking API endpoints...'));
  
  for (const endpoint of endpoints) {
    try {
      const response = await axios.get(`${API_URL}${endpoint}`, {
        timeout: TIMEOUT,
        validateStatus: (status) => status < 500 // Accept 4xx as valid (auth required)
      });
      
      if (response.status < 500) {
        console.log(colors.success(`✅ ${endpoint} - accessible`));
      } else {
        console.log(colors.error(`❌ ${endpoint} - server error (${response.status})`));
      }
    } catch (error) {
      if (error.response && error.response.status < 500) {
        console.log(colors.success(`✅ ${endpoint} - accessible (${error.response.status})`));
      } else {
        console.log(colors.error(`❌ ${endpoint} - ${error.message}`));
      }
    }
  }
}

// Main function
async function main() {
  console.log(colors.bold('\n🚀 Frontend-Backend Connectivity Check\n'));
  
  // Check if backend is healthy
  const isHealthy = await checkBackendHealth();
  
  if (isHealthy) {
    // Check specific API endpoints
    await checkApiEndpoints();
    
    console.log(colors.success('\n✅ Backend connectivity check completed successfully'));
    console.log(colors.info('   The frontend should be able to communicate with the backend'));
    process.exit(0);
  } else {
    console.log(colors.error('\n❌ Backend connectivity check failed'));
    console.log(colors.warning('   The frontend may not work properly without backend access'));
    console.log(colors.info('\n📝 To start the backend server:'));
    console.log(colors.info('   cd ../backend && npm start'));
    process.exit(1);
  }
}

// Handle script execution
if (require.main === module) {
  main().catch((error) => {
    console.error(colors.error('❌ Unexpected error:'), error.message);
    process.exit(1);
  });
}

module.exports = { checkBackendHealth, checkApiEndpoints };
