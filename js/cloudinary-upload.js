/**
 * Cloudinary free unsigned upload utility
 * Uses Cloudinary's free tier (25GB storage, 25GB bandwidth/month)
 * No backend required — unsigned upload preset
 */

const CLOUD_NAME = "dfji8q44o";
const UPLOAD_PRESET = "aionskill_unsigned";

/**
 * Upload a single image file to Cloudinary.
 * Returns the secure HTTPS URL of the uploaded image.
 * @param {File} file
 * @param {string} folder - optional subfolder e.g. "skills" or "jobs"
 * @returns {Promise<string>} secure URL
 */
export async function uploadImageToCloudinary(file, folder = "uploads") {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", UPLOAD_PRESET);
  formData.append("folder", folder);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    { method: "POST", body: formData }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || "Image upload failed");
  }

  const data = await res.json();
  return data.secure_url;
}

/**
 * Validate an image file before uploading.
 * Throws if invalid.
 */
export function validateImageFile(file, maxMB = 5) {
  if (!file) throw new Error("No file selected.");
  if (!file.type.startsWith("image/")) throw new Error("Only image files are allowed.");
  if (file.size > maxMB * 1024 * 1024) throw new Error(`Image must be under ${maxMB}MB.`);
}
