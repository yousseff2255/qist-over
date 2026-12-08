"""
Qest Awfar Image Schemas — Phase 5

Pydantic models for secure car listing image upload, confirmation, and retrieval.
- Upload: accepts file metadata, returns a server-generated upload token/path.
- Confirm: registers the uploaded image in the car_images table.
- Read: returns signed URLs for private Storage bucket images.
"""

from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


# --- Constants ---

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_IMAGES_PER_LISTING = 10


# --- Upload Request / Response ---

class ImageUploadRequest(BaseModel):
    """Request metadata for generating a presigned upload URL or accepting a direct upload."""
    filename: str = Field(..., min_length=1, max_length=255, description="Original filename")
    content_type: str = Field(..., description="MIME type of the image (image/jpeg, image/png, image/webp)")
    is_primary: bool = Field(default=False, description="Mark this image as the primary listing thumbnail")

    @field_validator("content_type")
    @classmethod
    def validate_content_type(cls, v: str) -> str:
        normalized = v.strip().lower()
        if normalized not in ALLOWED_CONTENT_TYPES:
            raise ValueError(
                f"Unsupported content type '{v}'. Allowed: {', '.join(sorted(ALLOWED_CONTENT_TYPES))}"
            )
        return normalized

    @field_validator("filename")
    @classmethod
    def validate_filename(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("Filename must not be blank.")
        # Sanitize path traversal characters
        for char in ("\\", "/", "..", "\x00"):
            if char in stripped:
                raise ValueError(f"Filename contains disallowed character: {char!r}")
        return stripped


class ImageUploadResponse(BaseModel):
    """Response returned after a successful image upload."""
    image_id: str = Field(..., description="car_images record ID")
    storage_path: str = Field(..., description="Server-generated storage path in the private bucket")
    listing_id: str = Field(..., description="Associated listing ID")
    is_primary: bool = Field(default=False, description="Whether this is the primary image")
    display_order: int = Field(..., ge=0, description="Display order assigned by the server")
    message: str = Field(default="Image uploaded successfully.")


# --- Signed URL Response (for reading images) ---

class SignedImageURL(BaseModel):
    """A single image with its signed URL for temporary access."""
    storage_path: str
    signed_url: str
    is_primary: bool = False
    display_order: int = 0


class ListingImagesResponse(BaseModel):
    """Collection of signed URLs for a listing's images."""
    listing_id: str
    images: List[SignedImageURL] = Field(default_factory=list)
    expires_in_seconds: int = Field(default=3600, description="URL validity in seconds")


# --- Delete Response ---

class ImageDeleteResponse(BaseModel):
    """Response for admin image deletion."""
    image_id: str
    storage_path: str
    message: str = Field(default="Image deleted successfully.")
