/**
 * Cloudflare D1 Database Client
 * Handles order data persistence in Cloudflare D1 SQL database
 * Database: orders
 * UUID: 68f4113e-003b-44d3-800e-cc236bf1c847
 */

class D1Client {
    constructor() {
        this.apiEndpoint = '/api/d1';  // Set default immediately
        this.databaseId = '68f4113e-003b-44d3-800e-cc236bf1c847';
        this.databaseName = 'orders';
        this.accountId = null;
        this.apiToken = null;
        this.initialized = false;
    }

    /**
     * Initialize the D1 client with configuration
     */
    async initialize(config = {}) {
        try {
            // Get configuration from environment or config parameter
            // Always ensure we have a valid endpoint
            this.apiEndpoint = config.apiEndpoint || window.D1_API_ENDPOINT || '/api/d1';
            
            // If still null/undefined, force default
            if (!this.apiEndpoint) {
                this.apiEndpoint = '/api/d1';
            }
            
            this.accountId = config.accountId || window.D1_ACCOUNT_ID;
            this.apiToken = config.apiToken || window.D1_API_TOKEN;

            // Validate configuration
            if (!this.accountId || !this.apiToken) {
                console.warn('[D1Client] Missing account ID or API token - will use server-side endpoint');
                // Will rely on server-side proxy endpoint
            }

            this.initialized = true;
            console.log('[D1Client] Initialized successfully with endpoint:', this.apiEndpoint);
            return true;
        } catch (error) {
            console.error('[D1Client] Initialization failed:', error);
            return false;
        }
    }

    /**
     * Check if D1 service is available
     */
    async checkHealth() {
        try {
            const response = await fetch(`${this.apiEndpoint}/health`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const data = await response.json();
                return data.success && data.database === 'orders';
            }
            return false;
        } catch (error) {
            console.error('[D1Client] Health check failed:', error);
            return false;
        }
    }

    /**
     * Insert a new order into the database
     * @param {Object} orderData - Order information
     * @returns {Promise<Object>} Result with order ID
     */
    async createOrder(orderData) {
        try {
            if (!this.initialized) {
                await this.initialize();
            }

            const response = await fetch(`${this.apiEndpoint}/orders`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    orderNumber: orderData.orderNumber,
                    customerName: orderData.customerName,
                    customerEmail: orderData.customerEmail,
                    customerPhone: orderData.customerPhone || null,
                    customerAddress: orderData.customerAddress || null,
                    notes: orderData.notes || null,
                    deviceName: orderData.deviceName || null,
                    filesGenerated: orderData.filesGenerated || '[]',
                    r2Uploaded: orderData.r2Uploaded || false,
                    r2Path: orderData.r2Path || null,
                    r2Files: orderData.r2Files || '[]',
                    status: orderData.status || 'pending',
                    metadata: orderData.metadata || '{}'
                })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'Failed to create order in database');
            }

            const result = await response.json();
            console.log('[D1Client] Order created:', result);
            return result;
        } catch (error) {
            console.error('[D1Client] Failed to create order:', error);
            throw error;
        }
    }

    /**
     * Get order by order number
     */
    async getOrder(orderNumber) {
        try {
            const response = await fetch(`${this.apiEndpoint}/orders/${orderNumber}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error('Order not found');
            }

            const result = await response.json();
            return result.data;
        } catch (error) {
            console.error('[D1Client] Failed to get order:', error);
            throw error;
        }
    }

    /**
     * Update order status
     */
    async updateOrderStatus(orderNumber, status) {
        try {
            const response = await fetch(`${this.apiEndpoint}/orders/${orderNumber}/status`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status })
            });

            if (!response.ok) {
                throw new Error('Failed to update order status');
            }

            return await response.json();
        } catch (error) {
            console.error('[D1Client] Failed to update order status:', error);
            throw error;
        }
    }

    /**
     * Get recent orders
     */
    async getRecentOrders(limit = 10) {
        try {
            const response = await fetch(`${this.apiEndpoint}/orders?limit=${limit}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error('Failed to fetch orders');
            }

            const result = await response.json();
            return result;  // Return full result object with {success, data, count}
        } catch (error) {
            console.error('[D1Client] Failed to get recent orders:', error);
            throw error;
        }
    }

    /**
     * Search orders by customer email
     */
    async searchOrdersByEmail(email) {
        try {
            const response = await fetch(`${this.apiEndpoint}/orders/search?email=${encodeURIComponent(email)}`, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                throw new Error('Failed to search orders');
            }

            const result = await response.json();
            return result.data;
        } catch (error) {
            console.error('[D1Client] Failed to search orders:', error);
            throw error;
        }
    }
}

// Initialize and expose globally
window.D1Client = new D1Client();

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.D1Client.initialize().catch(err => {
            console.warn('[D1Client] Auto-initialization failed:', err);
        });
    });
} else {
    window.D1Client.initialize().catch(err => {
        console.warn('[D1Client] Auto-initialization failed:', err);
    });
}

console.log('[D1Client] Cloudflare D1 client loaded');
