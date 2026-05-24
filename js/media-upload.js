// Media Upload Module - Handles PDF, Images, and YouTube Videos
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-storage.js";

class MediaUpload {
  constructor() {
    this.storage = getStorage();
    this.maxImageSize = 5 * 1024 * 1024; // 5MB
    this.maxPdfSize = 10 * 1024 * 1024; // 10MB
    this.maxVideoSize = 50 * 1024 * 1024; // 50MB
  }

  // Extract YouTube video ID from URL
  extractYouTubeId(url) {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/,
      /youtube\.com\/embed\/([^&\n?#]+)/,
      /youtube\.com\/v\/([^&\n?#]+)/
    ];
    
    for (let pattern of patterns) {
      const match = url.match(pattern);
      if (match && match[1]) {
        return match[1];
      }
    }
    return null;
  }

  // Validate YouTube URL
  isValidYouTubeUrl(url) {
    return this.extractYouTubeId(url) !== null;
  }

  // Get YouTube thumbnail
  getYouTubeThumbnail(videoId) {
    return `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
  }

  // Get YouTube embed URL
  getYouTubeEmbedUrl(videoId) {
    return `https://www.youtube.com/embed/${videoId}`;
  }

  // Validate image file
  validateImage(file) {
    const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    
    if (!validTypes.includes(file.type)) {
      throw new Error('Invalid image format. Supported: JPG, PNG, GIF, WebP');
    }
    
    if (file.size > this.maxImageSize) {
      throw new Error(`Image too large. Max: 5MB, Got: ${(file.size / 1024 / 1024).toFixed(2)}MB`);
    }
    
    return true;
  }

  // Validate PDF file
  validatePdf(file) {
    if (file.type !== 'application/pdf') {
      throw new Error('Invalid file format. Only PDF files are supported');
    }
    
    if (file.size > this.maxPdfSize) {
      throw new Error(`PDF too large. Max: 10MB, Got: ${(file.size / 1024 / 1024).toFixed(2)}MB`);
    }
    
    return true;
  }

  // Validate video file
  validateVideo(file) {
    const validTypes = ['video/mp4', 'video/webm', 'video/ogg'];
    
    if (!validTypes.includes(file.type)) {
      throw new Error('Invalid video format. Supported: MP4, WebM, OGG');
    }
    
    if (file.size > this.maxVideoSize) {
      throw new Error(`Video too large. Max: 50MB, Got: ${(file.size / 1024 / 1024).toFixed(2)}MB`);
    }
    
    return true;
  }

  // Upload image to Firebase Storage
  async uploadImage(file, userId, skillId) {
    this.validateImage(file);
    
    const fileName = `${Date.now()}_${file.name}`;
    const filePath = `skills/${userId}/${skillId}/images/${fileName}`;
    const fileRef = ref(this.storage, filePath);
    
    try {
      await uploadBytes(fileRef, file);
      const downloadUrl = await getDownloadURL(fileRef);
      
      return {
        success: true,
        url: downloadUrl,
        type: 'image',
        fileName: file.name,
        size: file.size,
        uploadedAt: new Date().toISOString()
      };
    } catch (error) {
      throw new Error(`Image upload failed: ${error.message}`);
    }
  }

  // Upload PDF to Firebase Storage
  async uploadPdf(file, userId, skillId) {
    this.validatePdf(file);
    
    const fileName = `${Date.now()}_${file.name}`;
    const filePath = `skills/${userId}/${skillId}/pdfs/${fileName}`;
    const fileRef = ref(this.storage, filePath);
    
    try {
      await uploadBytes(fileRef, file);
      const downloadUrl = await getDownloadURL(fileRef);
      
      return {
        success: true,
        url: downloadUrl,
        type: 'pdf',
        fileName: file.name,
        size: file.size,
        uploadedAt: new Date().toISOString()
      };
    } catch (error) {
      throw new Error(`PDF upload failed: ${error.message}`);
    }
  }

  // Upload video to Firebase Storage
  async uploadVideo(file, userId, skillId) {
    this.validateVideo(file);
    
    const fileName = `${Date.now()}_${file.name}`;
    const filePath = `skills/${userId}/${skillId}/videos/${fileName}`;
    const fileRef = ref(this.storage, filePath);
    
    try {
      await uploadBytes(fileRef, file);
      const downloadUrl = await getDownloadURL(fileRef);
      
      return {
        success: true,
        url: downloadUrl,
        type: 'video',
        fileName: file.name,
        size: file.size,
        uploadedAt: new Date().toISOString()
      };
    } catch (error) {
      throw new Error(`Video upload failed: ${error.message}`);
    }
  }

  // Add YouTube video (no upload needed, just validate and store URL)
  async addYouTubeVideo(youtubeUrl) {
    const videoId = this.extractYouTubeId(youtubeUrl);
    
    if (!videoId) {
      throw new Error('Invalid YouTube URL. Please provide a valid YouTube link');
    }
    
    return {
      success: true,
      videoId: videoId,
      url: youtubeUrl,
      embedUrl: this.getYouTubeEmbedUrl(videoId),
      thumbnail: this.getYouTubeThumbnail(videoId),
      type: 'youtube',
      uploadedAt: new Date().toISOString()
    };
  }

  // Delete file from Firebase Storage
  async deleteFile(fileUrl) {
    try {
      const fileRef = ref(this.storage, fileUrl);
      await deleteObject(fileRef);
      return { success: true, message: 'File deleted successfully' };
    } catch (error) {
      throw new Error(`Delete failed: ${error.message}`);
    }
  }

  // Get file size in readable format
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }

  // Get file icon based on type
  getFileIcon(type) {
    const icons = {
      'image': '🖼️',
      'pdf': '📄',
      'video': '🎥',
      'youtube': '📺'
    };
    return icons[type] || '📎';
  }
}

// Export singleton instance
export const mediaUpload = new MediaUpload();
