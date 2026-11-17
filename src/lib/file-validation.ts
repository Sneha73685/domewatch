// File-type rules for the photo and video detection uploads.
// Validation uses the MIME type reported by the browser for the selected file.

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif"] as const;
export const ACCEPTED_VIDEO_TYPES = ["video/mp4", "video/quicktime"] as const;

/** Value for an `<input type="file" accept>` attribute. */
export function toAcceptAttribute(types: readonly string[]): string {
  return types.join(", ");
}

export function isAcceptedFileType(file: Pick<File, "type">, types: readonly string[]): boolean {
  return types.includes(file.type);
}
