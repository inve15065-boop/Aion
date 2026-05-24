// Comprehensive Skill Media Handler - Real working implementation
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-storage.js";
import { db } from "./firebase-config.js";
import { collection, addDoc } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

class SkillMediaHandler {
  constructor() {
    this.storage = getStorage();
    this.selectedMedia = {
      images: [],
      pdfs: [],
      videos: [],
      youtubeLinks: []
    };
  }

  // Validate and add image
  addImage(file) {
    if (!file.type.startsWith('image/')) {
      throw new Error('Invalid image format');
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Image too large (max 5MB)');
    }
    this.selectedMedia.images.push(file);
    return { name: file.name, size: this.formatSize(file.size) };
  }

  // Validate and add PDF
  addPdf(file) {
    if (file.type !== 'application/pdf') {
      throw new Error('Only PDF files allowed');
    }
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('PDF too large (max 10MB)');
    }
    this.selectedMedia.pdfs.push(file);
    return { name: file.name, size: this.formatSize(file.size) };
  }

  // Validate and add video
  addVideo(file) {
    if (!file.type.startsWith('video/')) {
      throw new Error('Invalid video format');
    }
    if (file.size > 50 * 1024 * 1024) {
      throw new Error('Video too large (max 50MB)');
    }
    this.selectedMedia.videos.push(file);
    return { name: file.name, size: this.formatSize(file.size) };
  }

  // Validate and add YouTube link
  addYouTubeLink(url) {
    const videoId = this.extractYouTubeId(url);
    if (!videoId) {
      throw new Error('Invalid YouTube URL');
    }
    this.selectedMedia.youtubeLinks.push({
      url: url,
      videoId: videoId,
      thumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`
    });
    return { videoId: videoId, url: url };
  }

  // Extract YouTube video ID
  extractYouTubeId(url) {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/,
      /youtube\.com\/embed\/([^&\n?#]+)/
    ];
    for (let pattern of patterns) {
      const match = url.match(pattern);
      if (match) return match[1];
    }
    return null;
  }

  // Format file size
  formatSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }

  // Upload all media files to Firebase Storage
  async uploadAllMedia(userId, skillId) {
    const uploadedMedia = {
      images: [],
      pdfs: [],
      videos: [],
      youtubeLinks: this.selectedMedia.youtubeLinks
    };

    // Upload images
    for (let image of this.selectedMedia.images) {
      const url = await this.uploadFile(image, `skills/${userId}/${skillId}/images`);
      uploadedMedia.images.push({ name: image.name, url: url });
    }

    // Upload PDFs
    for (let pdf of this.selectedMedia.pdfs) {
      const url = await this.uploadFile(pdf, `skills/${userId}/${skillId}/pdfs`);
      uploadedMedia.pdfs.push({ name: pdf.name, url: url });
    }

    // Upload videos
    for (let video of this.selectedMedia.videos) {
      const url = await this.uploadFile(video, `skills/${userId}/${skillId}/videos`);
      uploadedMedia.videos.push({ name: video.name, url: url });
    }

    return uploadedMedia;
  }

  // Upload single file
  async uploadFile(file, path) {
    const fileName = `${Date.now()}_${file.name}`;
    const fileRef = ref(this.storage, `${path}/${fileName}`);
    await uploadBytes(fileRef, file);
    return await getDownloadURL(fileRef);
  }

  // Clear selected media
  clearMedia() {
    this.selectedMedia = {
      images: [],
      pdfs: [],
      videos: [],
      youtubeLinks: []
    };
  }

  // Get selected media count
  getMediaCount() {
    return {
      images: this.selectedMedia.images.length,
      pdfs: this.selectedMedia.pdfs.length,
      videos: this.selectedMedia.videos.length,
      youtube: this.selectedMedia.youtubeLinks.length,
      total: this.selectedMedia.images.length + this.selectedMedia.pdfs.length + this.selectedMedia.videos.length + this.selectedMedia.youtubeLinks.length
    };
  }
}

export const skillMediaHandler = new SkillMediaHandler();
