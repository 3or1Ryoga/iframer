/**
 * Google Drive Operations
 * Handles file uploads and management
 */

// Drive folder configuration
const DRIVE_CONFIG = {
  RESUMES_FOLDER: 'Job Application Resumes',
  PORTFOLIOS_FOLDER: 'Job Application Portfolios',
  TEMP_FOLDER: 'Job Application Temp',
  MAX_FILE_SIZE: 5 * 1024 * 1024, // 5MB
  ALLOWED_TYPES: {
    resume: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    portfolio: ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'application/zip'],
    image: ['image/jpeg', 'image/png', 'image/gif']
  }
};

/**
 * Initialize Drive folders
 */
function initializeDriveFolders() {
  try {
    const folders = [
      DRIVE_CONFIG.RESUMES_FOLDER,
      DRIVE_CONFIG.PORTFOLIOS_FOLDER,
      DRIVE_CONFIG.TEMP_FOLDER
    ];
    
    const createdFolders = {};
    
    folders.forEach(folderName => {
      let folder = getOrCreateFolder(folderName);
      if (folder) {
        createdFolders[folderName] = folder.getId();
        console.log(`Folder initialized: ${folderName} (${folder.getId()})`);
      }
    });
    
    return createdFolders;
  } catch (error) {
    console.error('Error initializing Drive folders:', error);
    throw error;
  }
}

/**
 * Get or create a folder in Google Drive
 */
function getOrCreateFolder(folderName, parentFolder = null) {
  try {
    let searchQuery = `name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    
    if (parentFolder) {
      searchQuery += ` and '${parentFolder.getId()}' in parents`;
    }
    
    const existingFolders = DriveApp.searchFiles(searchQuery);
    
    if (existingFolders.hasNext()) {
      return existingFolders.next();
    }
    
    // Create new folder
    if (parentFolder) {
      return parentFolder.createFolder(folderName);
    } else {
      return DriveApp.createFolder(folderName);
    }
  } catch (error) {
    console.error(`Error creating/getting folder ${folderName}:`, error);
    throw error;
  }
}

/**
 * Upload file to Google Drive
 */
function uploadToGoogleDrive(fileData, filename, mimeType, fileType = 'resume') {
  try {
    // Validate file size
    const fileSize = calculateBase64Size(fileData);
    if (fileSize > DRIVE_CONFIG.MAX_FILE_SIZE) {
      throw new Error(`File size exceeds limit. Max size: ${DRIVE_CONFIG.MAX_FILE_SIZE / 1024 / 1024}MB`);
    }
    
    // Validate MIME type
    if (!isValidMimeType(mimeType, fileType)) {
      throw new Error(`Invalid file type. Allowed types: ${DRIVE_CONFIG.ALLOWED_TYPES[fileType].join(', ')}`);
    }
    
    // Determine target folder
    let targetFolderName;
    switch (fileType) {
      case 'resume':
        targetFolderName = DRIVE_CONFIG.RESUMES_FOLDER;
        break;
      case 'portfolio':
        targetFolderName = DRIVE_CONFIG.PORTFOLIOS_FOLDER;
        break;
      default:
        targetFolderName = DRIVE_CONFIG.TEMP_FOLDER;
    }
    
    const targetFolder = getOrCreateFolder(targetFolderName);
    
    // Generate unique filename
    const timestamp = Date.now();
    const sanitizedFilename = sanitizeFilename(filename);
    const uniqueFilename = `${timestamp}_${sanitizedFilename}`;
    
    // Convert base64 to blob
    const blob = Utilities.newBlob(
      Utilities.base64Decode(fileData),
      mimeType,
      uniqueFilename
    );
    
    // Upload file
    const file = targetFolder.createFile(blob);
    
    // Set file permissions (view access for anyone with link)
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    
    // Log upload
    console.log(`File uploaded: ${uniqueFilename} (${file.getId()}) to ${targetFolderName}`);
    
    return {
      fileId: file.getId(),
      fileName: uniqueFilename,
      fileUrl: file.getUrl(),
      downloadUrl: `https://drive.google.com/uc?export=download&id=${file.getId()}`,
      size: fileSize,
      mimeType: mimeType,
      uploadedAt: new Date().toISOString()
    };
    
  } catch (error) {
    console.error('Error uploading to Drive:', error);
    throw error;
  }
}

/**
 * Upload multiple files
 */
function uploadMultipleFiles(files) {
  try {
    const results = [];
    const errors = [];
    
    files.forEach((fileData, index) => {
      try {
        const result = uploadToGoogleDrive(
          fileData.data,
          fileData.filename,
          fileData.mimeType,
          fileData.type || 'resume'
        );
        results.push({
          index: index,
          success: true,
          ...result
        });
      } catch (error) {
        errors.push({
          index: index,
          success: false,
          filename: fileData.filename,
          error: error.message
        });
      }
    });
    
    return {
      successful: results,
      failed: errors,
      totalUploaded: results.length,
      totalFailed: errors.length
    };
  } catch (error) {
    console.error('Error uploading multiple files:', error);
    throw error;
  }
}

/**
 * Delete file from Drive
 */
function deleteFileFromDrive(fileId) {
  try {
    const file = DriveApp.getFileById(fileId);
    file.setTrashed(true);
    console.log(`File deleted: ${fileId}`);
    return true;
  } catch (error) {
    console.error('Error deleting file:', error);
    return false;
  }
}

/**
 * Get file metadata
 */
function getFileMetadata(fileId) {
  try {
    const file = DriveApp.getFileById(fileId);
    return {
      id: file.getId(),
      name: file.getName(),
      size: file.getSize(),
      mimeType: file.getBlob().getContentType(),
      createdDate: file.getDateCreated(),
      lastModified: file.getLastUpdated(),
      url: file.getUrl(),
      downloadUrl: `https://drive.google.com/uc?export=download&id=${file.getId()}`,
      isInTrash: file.isTrashed()
    };
  } catch (error) {
    console.error('Error getting file metadata:', error);
    return null;
  }
}

/**
 * List files in folder
 */
function listFilesInFolder(folderName, limit = 100) {
  try {
    const folder = getOrCreateFolder(folderName);
    const files = folder.getFiles();
    const fileList = [];
    let count = 0;
    
    while (files.hasNext() && count < limit) {
      const file = files.next();
      fileList.push({
        id: file.getId(),
        name: file.getName(),
        size: file.getSize(),
        mimeType: file.getBlob().getContentType(),
        createdDate: file.getDateCreated(),
        lastModified: file.getLastUpdated(),
        url: file.getUrl()
      });
      count++;
    }
    
    return fileList;
  } catch (error) {
    console.error('Error listing files:', error);
    return [];
  }
}

/**
 * Clean up old files (older than specified days)
 */
function cleanupOldFiles(folderName, daysOld = 30) {
  try {
    const folder = getOrCreateFolder(folderName);
    const files = folder.getFiles();
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);
    
    let deletedCount = 0;
    
    while (files.hasNext()) {
      const file = files.next();
      if (file.getDateCreated() < cutoffDate) {
        file.setTrashed(true);
        deletedCount++;
        console.log(`Deleted old file: ${file.getName()}`);
      }
    }
    
    return {
      deletedCount: deletedCount,
      cutoffDate: cutoffDate
    };
  } catch (error) {
    console.error('Error cleaning up old files:', error);
    return { deletedCount: 0 };
  }
}

/**
 * Create shareable link with expiration
 */
function createShareableLink(fileId, expirationDays = 7) {
  try {
    const file = DriveApp.getFileById(fileId);
    
    // Set sharing permissions
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    
    // Note: Google Drive doesn't support automatic link expiration via Apps Script
    // This would need to be handled by a scheduled function that removes sharing
    
    const shareableUrl = file.getUrl();
    const expirationDate = new Date();
    expirationDate.setDate(expirationDate.getDate() + expirationDays);
    
    return {
      url: shareableUrl,
      fileId: fileId,
      fileName: file.getName(),
      expirationDate: expirationDate,
      note: 'Expiration must be handled by scheduled cleanup'
    };
  } catch (error) {
    console.error('Error creating shareable link:', error);
    throw error;
  }
}

/**
 * Convert file to PDF (if supported)
 */
function convertToPDF(fileId) {
  try {
    const file = DriveApp.getFileById(fileId);
    const mimeType = file.getBlob().getContentType();
    
    // Check if conversion is supported
    const convertibleTypes = [
      'application/vnd.google-apps.document',
      'application/vnd.google-apps.presentation',
      'application/vnd.google-apps.spreadsheet'
    ];
    
    if (!convertibleTypes.includes(mimeType)) {
      throw new Error('File type not convertible to PDF');
    }
    
    // Get PDF blob
    const pdfBlob = file.getAs('application/pdf');
    
    // Create new PDF file
    const pdfFolder = getOrCreateFolder('Converted PDFs');
    const pdfFileName = file.getName().replace(/\.[^/.]+$/, '') + '.pdf';
    const pdfFile = pdfFolder.createFile(pdfBlob.setName(pdfFileName));
    
    return {
      originalFileId: fileId,
      pdfFileId: pdfFile.getId(),
      pdfFileName: pdfFileName,
      pdfUrl: pdfFile.getUrl()
    };
  } catch (error) {
    console.error('Error converting to PDF:', error);
    throw error;
  }
}

// Helper functions

/**
 * Validate MIME type
 */
function isValidMimeType(mimeType, fileType) {
  const allowedTypes = DRIVE_CONFIG.ALLOWED_TYPES[fileType];
  return allowedTypes && allowedTypes.includes(mimeType);
}

/**
 * Sanitize filename
 */
function sanitizeFilename(filename) {
  return filename.replace(/[^a-z0-9.]/gi, '_').toLowerCase();
}

/**
 * Calculate base64 file size
 */
function calculateBase64Size(base64String) {
  // Remove data URL prefix if present
  const base64Data = base64String.split(',').pop();
  
  // Calculate size: base64 is ~33% larger than binary
  const padding = (base64Data.match(/=/g) || []).length;
  return Math.floor((base64Data.length * 3) / 4) - padding;
}

/**
 * Get storage usage statistics
 */
function getStorageStats() {
  try {
    const folders = [
      DRIVE_CONFIG.RESUMES_FOLDER,
      DRIVE_CONFIG.PORTFOLIOS_FOLDER,
      DRIVE_CONFIG.TEMP_FOLDER
    ];
    
    const stats = {};
    let totalSize = 0;
    let totalFiles = 0;
    
    folders.forEach(folderName => {
      try {
        const folder = getOrCreateFolder(folderName);
        const files = folder.getFiles();
        let folderSize = 0;
        let fileCount = 0;
        
        while (files.hasNext()) {
          const file = files.next();
          folderSize += file.getSize();
          fileCount++;
        }
        
        stats[folderName] = {
          files: fileCount,
          sizeBytes: folderSize,
          sizeMB: Math.round(folderSize / 1024 / 1024 * 100) / 100
        };
        
        totalSize += folderSize;
        totalFiles += fileCount;
      } catch (error) {
        console.error(`Error getting stats for ${folderName}:`, error);
        stats[folderName] = { error: error.message };
      }
    });
    
    stats.total = {
      files: totalFiles,
      sizeBytes: totalSize,
      sizeMB: Math.round(totalSize / 1024 / 1024 * 100) / 100
    };
    
    return stats;
  } catch (error) {
    console.error('Error getting storage stats:', error);
    return { error: error.message };
  }
}

/**
 * Schedule file cleanup (to be called by time-driven trigger)
 */
function scheduledCleanup() {
  try {
    console.log('Starting scheduled cleanup...');
    
    const tempCleanup = cleanupOldFiles(DRIVE_CONFIG.TEMP_FOLDER, 1); // 1 day
    const resumeCleanup = cleanupOldFiles(DRIVE_CONFIG.RESUMES_FOLDER, 90); // 90 days
    const portfolioCleanup = cleanupOldFiles(DRIVE_CONFIG.PORTFOLIOS_FOLDER, 90); // 90 days
    
    const totalDeleted = tempCleanup.deletedCount + resumeCleanup.deletedCount + portfolioCleanup.deletedCount;
    
    console.log(`Cleanup completed. Total files deleted: ${totalDeleted}`);
    
    return {
      temp: tempCleanup,
      resumes: resumeCleanup,
      portfolios: portfolioCleanup,
      totalDeleted: totalDeleted
    };
  } catch (error) {
    console.error('Error in scheduled cleanup:', error);
    return { error: error.message };
  }
}