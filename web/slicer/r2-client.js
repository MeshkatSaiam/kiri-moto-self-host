/**
 * Cloudflare R2 Client
 * Browser-side JavaScript for R2 integration
 */

class R2Client {
    constructor() {
        this.baseUrl = '/api/r2';
        this.isAvailable = false;
        this.serviceInfo = null;
        
        // Initialize on load
        this.checkAvailability();
    }

    /**
     * Check if R2 service is available and properly configured
     */
    async checkAvailability() {
        try {
            const response = await fetch(`${this.baseUrl}/info`);
            this.serviceInfo = await response.json();
            this.isAvailable = this.serviceInfo.enabled && 
                              this.serviceInfo.configured.accountId && 
                              this.serviceInfo.configured.bucketName && 
                              this.serviceInfo.configured.apiToken;
            
            console.log('R2 service availability:', this.isAvailable ? 'Available' : 'Not available');
            return this.isAvailable;
        } catch (error) {
            console.log('R2 availability check failed:', error.message);
            this.isAvailable = false;
            return false;
        }
    }

    /**
     * Check R2 service health
     */
    async checkHealth() {
        try {
            const response = await fetch(`${this.baseUrl}/health`);
            const health = await response.json();
            return health.status === 'healthy';
        } catch (error) {
            console.log('R2 health check failed:', error.message);
            return false;
        }
    }

    /**
     * Upload a single file to R2
     */
    async uploadFile(file, metadata = {}) {
        if (!this.isAvailable) {
            throw new Error('R2 service is not available');
        }

        try {
            const formData = new FormData();
            formData.append('file', file);
            
            // Add metadata
            if (metadata.description) formData.append('description', metadata.description);
            if (metadata.device) formData.append('device', metadata.device);
            if (metadata.orderDate) formData.append('orderDate', metadata.orderDate);
            if (metadata.orderNumber) formData.append('orderNumber', metadata.orderNumber);
            if (metadata.orderId) formData.append('orderId', metadata.orderId);

            const response = await fetch(`${this.baseUrl}/upload`, {
                method: 'POST',
                body: formData
            });

            const result = await response.json();
            
            if (!result.success) {
                throw new Error(result.message || 'Upload failed');
            }

            return result.file;
        } catch (error) {
            console.log('R2 file upload failed:', error.message);
            throw error;
        }
    }

    /**
     * Upload multiple files to R2
     */
    async uploadFiles(files, metadata = {}) {
        if (!this.isAvailable) {
            throw new Error('R2 service is not available');
        }

        try {
            const formData = new FormData();
            
            // Add all files
            for (let i = 0; i < files.length; i++) {
                formData.append('files', files[i]);
            }
            
            // Add metadata
            if (metadata.description) formData.append('description', metadata.description);
            if (metadata.device) formData.append('device', metadata.device);
            if (metadata.orderDate) formData.append('orderDate', metadata.orderDate);
            if (metadata.orderNumber) formData.append('orderNumber', metadata.orderNumber);
            if (metadata.orderId) formData.append('orderId', metadata.orderId);

            const response = await fetch(`${this.baseUrl}/upload-multiple`, {
                method: 'POST',
                body: formData
            });

            const result = await response.json();
            
            if (!result.success && result.files.length === 0) {
                throw new Error(result.message || 'Upload failed');
            }

            return {
                uploadedFiles: result.files,
                errors: result.errors || [],
                totalUploaded: result.files.length,
                totalFiles: files.length
            };
        } catch (error) {
            console.log('R2 multiple file upload failed:', error.message);
            throw error;
        }
    }

    /**
     * Create a folder in R2
     */
    async createFolder(folderName, description = '') {
        if (!this.isAvailable) {
            throw new Error('R2 service is not available');
        }

        try {
            const response = await fetch(`${this.baseUrl}/create-folder`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    folderName: folderName,
                    description: description
                })
            });

            const result = await response.json();
            
            if (!result.success) {
                throw new Error(result.message || 'Folder creation failed');
            }

            return result.folder;
        } catch (error) {
            console.log('R2 folder creation failed:', error.message);
            throw error;
        }
    }

    /**
     * Get service information
     */
    getServiceInfo() {
        return this.serviceInfo;
    }

    /**
     * Get upload limits and configuration
     */
    getUploadLimits() {
        if (!this.serviceInfo) return null;
        
        return {
            maxFileSize: this.serviceInfo.limits?.maxFileSize || '100MB',
            rateLimit: this.serviceInfo.limits?.rateLimit || '100 requests per 15 minutes',
            supportedFeatures: this.serviceInfo.features || {}
        };
    }
}

// Create global R2 client instance
window.R2Client = window.R2Client || new R2Client();

// Helper functions for integration with existing upload system
window.checkR2Availability = async function() {
    return await window.R2Client.checkAvailability();
};

window.uploadOrderFilesToR2 = async function(orderFiles, orderInfo) {
    try {
        const files = orderFiles.map(orderFile => {
            // Convert order file to File object for upload
            const content = orderFile.content || orderFile.data;
            const blob = new Blob([content], { type: orderFile.mimeType || 'application/octet-stream' });
            return new File([blob], orderFile.filename, { type: orderFile.mimeType });
        });

        const metadata = {
            description: `Order files for ${orderInfo.deviceName || 'unknown device'}`,
            device: orderInfo.deviceName || 'unknown',
            orderDate: orderInfo.orderDate || new Date().toISOString()
        };

        const result = await window.R2Client.uploadFiles(files, metadata);
        
        return {
            success: true,
            service: 'cloudflare-r2',
            uploadedFiles: result.uploadedFiles,
            errors: result.errors,
            message: `Uploaded ${result.totalUploaded}/${result.totalFiles} files to Cloudflare R2`
        };
    } catch (error) {
        console.log('R2 order upload failed:', error.message);
        return {
            success: false,
            service: 'cloudflare-r2',
            error: error.message
        };
    }
};

window.createR2OrderFolder = async function(orderInfo) {
    try {
        const folderName = `order-${orderInfo.deviceName || 'unknown'}-${new Date().toISOString().split('T')[0]}`;
        const description = `Order folder for ${orderInfo.deviceName || 'unknown device'} created on ${new Date().toLocaleDateString()}`;
        
        const folder = await window.R2Client.createFolder(folderName, description);
        
        return {
            success: true,
            service: 'cloudflare-r2',
            folder: folder,
            message: `Created folder: ${folderName}`
        };
    } catch (error) {
        console.log('R2 folder creation failed:', error.message);
        return {
            success: false,
            service: 'cloudflare-r2',
            error: error.message
        };
    }
};

window.uploadSingleFileToR2 = async function(file, metadata = {}) {
    try {
        const uploadedFile = await window.R2Client.uploadFile(file, metadata);
        
        return {
            success: true,
            service: 'cloudflare-r2',
            file: uploadedFile,
            message: `File uploaded to Cloudflare R2: ${file.name}`
        };
    } catch (error) {
        console.log('R2 single file upload failed:', error.message);
        return {
            success: false,
            service: 'cloudflare-r2',
            error: error.message
        };
    }
};

console.log('Cloudflare R2 client loaded successfully');