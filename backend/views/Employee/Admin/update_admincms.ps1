# PowerShell script to add Terms and Conditions tab to AdminCMS.ejs
 = Get-Content 'AdminCMS.ejs' -Raw

# Add Terms and Conditions tab button after auto-messages tab
 =  -replace '(<button class="cms-tab-btn" onclick="showTab\(''auto-messages''\)" id="tab-auto-messages">Auto\. Messages</button>)', '
                    <button class="cms-tab-btn" onclick="showTab(''terms-conditions'')" id="tab-terms-conditions">Terms & Conditions</button>'

# Add 'terms-conditions' to the tabs array in showTab function
 =  -replace "(\['hero-banner', 'banner', 'products', 'testimonials', 'offer', 'gallery', 'about', 'theme', 'auto-messages'\])", "['hero-banner', 'banner', 'products', 'testimonials', 'offer', 'gallery', 'about', 'theme', 'auto-messages', 'terms-conditions']"

# Add Terms and Conditions tab content before the closing </div> of content-area
 = @'
                <div class="cms-tab-content" id="tab-content-terms-conditions" style="display:none;">
                    <h3>Terms and Conditions Management</h3>
                    <div class="cms-section-content">
                        <div style="margin-bottom: 3em; padding: 1.5em; background: #f8f9fa; border-radius: 8px; border-left: 4px solid #6f42c1;">
                            <h4 style="margin-top: 0; color: #4b2e83;"> Terms and Conditions Content</h4>
                            <p style="color: #666; margin-bottom: 1.5em;">Manage the terms and conditions content for login and checkout processes.</p>
                            
                            <form id="terms-conditions-form" style="margin-bottom: 2em;">
                                <!-- Login Terms and Conditions -->
                                <div style="background: #e9ecef; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
                                    <h5 style="margin-top: 0; color: #495057;"> Login Terms and Conditions</h5>
                                    <div style="margin-bottom: 15px;">
                                        <label for="login-terms-content">Login Terms Content:</label><br>
                                        <textarea id="login-terms-content" name="loginTermsContent" rows="6" style="width: 100%; padding: 0.5em; margin-top: 0.5em;" placeholder="Enter the terms and conditions text that appears during login/registration..."></textarea>
                                        <small style="color: #666; display: block; margin-top: 0.5em;">This text will be displayed when users create an account or log in.</small>
                                    </div>
                                </div>
                                
                                <!-- Checkout Terms and Conditions -->
                                <div style="background: #e9ecef; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
                                    <h5 style="margin-top: 0; color: #495057;"> Checkout Terms and Conditions</h5>
                                    <div style="margin-bottom: 15px;">
                                        <label for="checkout-terms-content">Checkout Terms Content:</label><br>
                                        <textarea id="checkout-terms-content" name="checkoutTermsContent" rows="6" style="width: 100%; padding: 0.5em; margin-top: 0.5em;" placeholder="Enter the terms and conditions text that appears during checkout..."></textarea>
                                        <small style="color: #666; display: block; margin-top: 0.5em;">This text will be displayed when users proceed to checkout.</small>
                                    </div>
                                </div>
                                
                                <button type="submit" style="background: #6f42c1; color: white; border: none; padding: 0.75em 1.5em; border-radius: 4px; cursor: pointer; font-weight: bold;">Save Terms and Conditions</button>
                            </form>
                            
                            <div id="terms-conditions-status-message"></div>
                        </div>
                    </div>
                </div>
'@

# Find the position to insert the terms content (before the closing </div> of content-area)
 = .LastIndexOf('            </div>')
if ( -gt 0) {
     = .Insert(, )
}

# Save the updated content
 | Out-File 'AdminCMS.ejs' -Encoding UTF8

Write-Host "AdminCMS.ejs updated successfully with Terms and Conditions tab!"
