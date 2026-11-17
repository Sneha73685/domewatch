import { describe, expect, it } from "vitest";
import {
  ACCEPTED_IMAGE_TYPES,
  ACCEPTED_VIDEO_TYPES,
  isAcceptedFileType,
  toAcceptAttribute,
} from "./file-validation";

const file = (name: string, type: string) => new File(["x"], name, { type });

describe("isAcceptedFileType", () => {
  it.each([
    ["photo.jpg", "image/jpeg"],
    ["photo.png", "image/png"],
    ["anim.gif", "image/gif"],
  ])("accepts %s as an image", (name, type) => {
    expect(isAcceptedFileType(file(name, type), ACCEPTED_IMAGE_TYPES)).toBe(true);
  });

  it.each([
    ["photo.webp", "image/webp"],
    ["vector.svg", "image/svg+xml"],
    ["clip.mp4", "video/mp4"],
    ["notes.txt", "text/plain"],
    ["unknown", ""],
  ])("rejects %s as an image", (name, type) => {
    expect(isAcceptedFileType(file(name, type), ACCEPTED_IMAGE_TYPES)).toBe(false);
  });

  it("accepts MP4 and MOV videos and rejects other formats", () => {
    expect(isAcceptedFileType(file("a.mp4", "video/mp4"), ACCEPTED_VIDEO_TYPES)).toBe(true);
    expect(isAcceptedFileType(file("a.mov", "video/quicktime"), ACCEPTED_VIDEO_TYPES)).toBe(true);
    expect(isAcceptedFileType(file("a.webm", "video/webm"), ACCEPTED_VIDEO_TYPES)).toBe(false);
    expect(isAcceptedFileType(file("a.png", "image/png"), ACCEPTED_VIDEO_TYPES)).toBe(false);
  });

  it("checks the MIME type, not the file name", () => {
    expect(isAcceptedFileType(file("renamed.png", "application/pdf"), ACCEPTED_IMAGE_TYPES)).toBe(false);
  });
});

describe("toAcceptAttribute", () => {
  it("produces the accept attribute values used by the upload inputs", () => {
    expect(toAcceptAttribute(ACCEPTED_IMAGE_TYPES)).toBe("image/jpeg, image/png, image/gif");
    expect(toAcceptAttribute(ACCEPTED_VIDEO_TYPES)).toBe("video/mp4, video/quicktime");
  });
});
