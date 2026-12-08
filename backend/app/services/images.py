"""
Qest Awfar Image Service — Phase 5

Business logic for secure car listing image management:
- Upload images to Supabase Storage private bucket via service-role key.
- Register image metadata in the car_images table.
- Generate signed read URLs for private images.
- Delete images from both Storage and car_images.
- Enforce limits: max 10 images/listing, 5 MB max, JPEG/PNG/WebP only.
- Storage paths are server-generated (never from client input).
"""

import logging
import uuid
from typing import Any, Dict, List, Optional, Tuple

try:
    from supabase import Client
except ImportError:
    Client = Any

from app.core.config import settings
from app.schemas.images import (
    ALLOWED_CONTENT_TYPES,
    MAX_FILE_SIZE_BYTES,
    MAX_IMAGES_PER_LISTING,
    ImageDeleteResponse,
    ImageUploadResponse,
    ListingImagesResponse,
    SignedImageURL,
)

logger = logging.getLogger(__name__)

# Map MIME type to file extension
MIME_TO_EXTENSION = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


class ImageLimitExceededError(Exception):
    """Raised when a listing already has the maximum number of images."""
    pass


class ImageNotFoundError(Exception):
    """Raised when the specified image record does not exist."""
    pass


class ListingNotFoundError(Exception):
    """Raised when the specified listing does not exist."""
    pass


class InvalidListingStatusError(Exception):
    """Raised when the listing is not in a valid status for image operations."""
    pass


class StorageOperationError(Exception):
    """Raised when a Supabase Storage operation fails."""
    pass


class DatabaseOperationError(Exception):
    """Raised when a database operation fails."""
    pass


class ImageService:
    def __init__(self, db: Client):
        self.db = db
        self.bucket_name = settings.storage_bucket
        self.signed_url_expiry = settings.signed_url_expiry_seconds

    # =============================================
    # Helpers
    # =============================================

    def _generate_storage_path(self, listing_id: str, content_type: str) -> str:
        """
        Generate a unique, server-controlled storage path.
        Format: listings/{listing_id}/{uuid}.{ext}
        Never uses client-supplied filenames in the storage path.
        """
        ext = MIME_TO_EXTENSION.get(content_type, ".jpg")
        unique_name = str(uuid.uuid4())
        return f"listings/{listing_id}/{unique_name}{ext}"

    def _get_current_image_count(self, listing_id: str) -> int:
        """Count how many images a listing currently has."""
        try:
            response = (
                self.db.table("car_images")
                .select("id", count="exact")
                .eq("listing_id", listing_id)
                .execute()
            )
            return response.count if response.count is not None else 0
        except Exception as err:
            logger.error("Failed to count images for listing %s: %s", listing_id, err)
            raise DatabaseOperationError("Failed to check current image count.")

    def is_listing_owner(self, listing_id: str, user_id: str) -> bool:
        """Check whether the given authenticated user owns the listing."""
        try:
            response = (
                self.db.table("listings")
                .select("id, user_id")
                .eq("id", listing_id)
                .execute()
            )
            rows = response.data or []
            if not rows:
                return False
            owner_id = rows[0].get("user_id")
            return bool(owner_id and str(owner_id) == str(user_id))
        except Exception as err:
            logger.error("Failed to check listing ownership for %s: %s", listing_id, err)
            return False

    def _verify_listing_exists_and_status(
        self, listing_id: str, allowed_statuses: List[str]
    ) -> Dict[str, Any]:
        """
        Verify that a listing exists and is in one of the allowed statuses.
        Returns the listing record dict.
        """
        try:
            response = (
                self.db.table("listings")
                .select("id, status")
                .eq("id", listing_id)
                .execute()
            )
        except Exception as err:
            logger.error("Failed to verify listing %s: %s", listing_id, err)
            raise DatabaseOperationError("Failed to verify listing.")

        rows = response.data or []
        if not rows:
            raise ListingNotFoundError(f"Listing '{listing_id}' not found.")

        record = rows[0]
        current_status = record.get("status", "")
        if current_status not in allowed_statuses:
            raise InvalidListingStatusError(
                f"Listing '{listing_id}' has status '{current_status}'. "
                f"Image upload is only allowed for: {', '.join(allowed_statuses)}."
            )
        return record

    # =============================================
    # Upload
    # =============================================

    def upload_image(
        self,
        listing_id: str,
        file_bytes: bytes,
        content_type: str,
        is_primary: bool = False,
    ) -> ImageUploadResponse:
        """
        Upload an image to Supabase Storage and register it in car_images.

        Steps:
        1. Verify listing exists and is in pending_review status.
        2. Check image count limit (max 10).
        3. Validate file size (max 5 MB).
        4. Generate server-side storage path.
        5. Upload to Supabase Storage private bucket.
        6. Insert metadata into car_images table.
        7. On DB failure, clean up the uploaded file.
        """
        # Step 1: Verify listing accepts images (draft, pending_payment, or pending_review)
        self._verify_listing_exists_and_status(
            listing_id, ["draft", "pending_payment", "pending_review"]
        )

        # Step 2: Check image count
        current_count = self._get_current_image_count(listing_id)
        if current_count >= MAX_IMAGES_PER_LISTING:
            raise ImageLimitExceededError(
                f"Listing '{listing_id}' already has {current_count} images "
                f"(maximum: {MAX_IMAGES_PER_LISTING})."
            )

        # Step 3: Validate file size
        if len(file_bytes) > MAX_FILE_SIZE_BYTES:
            size_mb = len(file_bytes) / (1024 * 1024)
            raise ValueError(
                f"File size {size_mb:.1f} MB exceeds maximum of "
                f"{MAX_FILE_SIZE_BYTES / (1024 * 1024):.0f} MB."
            )

        if len(file_bytes) == 0:
            raise ValueError("File is empty.")

        # Step 4: Generate storage path
        storage_path = self._generate_storage_path(listing_id, content_type)

        # Step 5: Upload to Supabase Storage
        try:
            self.db.storage.from_(self.bucket_name).upload(
                path=storage_path,
                file=file_bytes,
                file_options={
                    "content-type": content_type,
                    "cache-control": "3600",
                    "upsert": "false",
                },
            )
        except Exception as err:
            logger.error("Storage upload failed for listing %s: %s", listing_id, err)
            raise StorageOperationError(f"Failed to upload image to storage: {err}")

        # All database operations after storage upload are protected by compensating cleanup
        new_image_id: Optional[str] = None
        try:
            # Pre-insert concurrency check: verify count didn't reach limit during upload
            pre_insert_count = self._get_current_image_count(listing_id)
            if pre_insert_count >= MAX_IMAGES_PER_LISTING:
                raise ImageLimitExceededError(
                    f"Listing '{listing_id}' reached the maximum limit of {MAX_IMAGES_PER_LISTING} images."
                )

            # Step 6: Determine display_order and insert metadata
            display_order = pre_insert_count  # Next sequential order

            # If is_primary, ensure no other image is marked primary
            if is_primary:
                try:
                    self.db.table("car_images").update(
                        {"is_primary": False}
                    ).eq("listing_id", listing_id).eq("is_primary", True).execute()
                except Exception as err:
                    logger.warning("Failed to unset previous primary image for listing %s: %s", listing_id, err)

            image_payload = {
                "listing_id": listing_id,
                "storage_path": storage_path,
                "is_primary": is_primary,
                "display_order": display_order,
            }

            try:
                insert_res = self.db.table("car_images").insert(image_payload).execute()
                if not insert_res.data:
                    raise DatabaseOperationError("Database returned no data after inserting image record.")
                image_record = insert_res.data[0]
                new_image_id = str(image_record.get("id"))
            except Exception as db_err:
                logger.error("car_images insert failed for listing %s: %s", listing_id, db_err)
                raise DatabaseOperationError("Failed to register image metadata. Upload was rolled back.")

            # Post-insert race condition detector:
            # If simultaneous uploads caused total images to exceed maximum, roll back this insert
            post_insert_count = self._get_current_image_count(listing_id)
            if post_insert_count > MAX_IMAGES_PER_LISTING:
                logger.warning(
                    "Concurrent upload race detected on listing %s: total images %d > max %d. Rolling back image %s.",
                    listing_id, post_insert_count, MAX_IMAGES_PER_LISTING, new_image_id,
                )
                if new_image_id:
                    try:
                        self.db.table("car_images").delete().eq("id", new_image_id).execute()
                    except Exception as rb_err:
                        logger.critical("Failed to delete excess car_images record %s: %s", new_image_id, rb_err)
                raise ImageLimitExceededError(
                    f"Listing '{listing_id}' reached the maximum limit of {MAX_IMAGES_PER_LISTING} images."
                )

        except Exception as post_upload_err:
            # Compensating cleanup: remove the uploaded storage file
            try:
                self.db.storage.from_(self.bucket_name).remove([storage_path])
                logger.info("Cleaned up orphaned storage file after failure: %s", storage_path)
            except Exception as cleanup_err:
                logger.critical("Failed to remove orphaned storage file %s: %s", storage_path, cleanup_err)
            raise

        return ImageUploadResponse(
            image_id=str(image_record.get("id")),
            storage_path=storage_path,
            listing_id=listing_id,
            is_primary=is_primary,
            display_order=display_order,
            message="Image uploaded successfully.",
        )

    # =============================================
    # Signed URLs — Read
    # =============================================

    def get_signed_urls_for_listing(
        self,
        listing_id: str,
        storage_paths: List[str],
    ) -> List[SignedImageURL]:
        """
        Generate signed read URLs for a list of storage paths.
        Uses batch create_signed_urls for efficiency.
        Returns empty list if no paths provided.
        """
        if not storage_paths:
            return []

        try:
            response = self.db.storage.from_(self.bucket_name).create_signed_urls(
                storage_paths,
                self.signed_url_expiry,
            )
        except Exception as err:
            logger.error("Failed to generate signed URLs for listing %s: %s", listing_id, err)
            # Return empty rather than crash the listing response
            return []

        # Parse response — may be a list directly or have .data attribute
        url_items = response if isinstance(response, list) else getattr(response, "data", response)
        if not isinstance(url_items, list):
            logger.warning("Unexpected signed URL response format for listing %s", listing_id)
            return []

        signed_images: List[SignedImageURL] = []
        for idx, item in enumerate(url_items):
            if not isinstance(item, dict):
                continue
            signed_url = item.get("signedURL") or item.get("signed_url") or item.get("signedUrl", "")
            if signed_url:
                path = item.get("path", storage_paths[idx] if idx < len(storage_paths) else "")
                signed_images.append(SignedImageURL(
                    storage_path=path,
                    signed_url=signed_url,
                    is_primary=False,  # Caller should enrich from car_images data
                    display_order=idx,
                ))

        return signed_images

    def get_listing_images_with_urls(
        self,
        listing_id: str,
    ) -> ListingImagesResponse:
        """
        Retrieve all images for a listing and generate signed URLs.
        Used by admin and potentially by the public detail endpoint.
        """
        try:
            response = (
                self.db.table("car_images")
                .select("id, listing_id, storage_path, is_primary, display_order")
                .eq("listing_id", listing_id)
                .order("is_primary", desc=True)
                .order("display_order")
                .execute()
            )
        except Exception as err:
            logger.error("Failed to query images for listing %s: %s", listing_id, err)
            return ListingImagesResponse(
                listing_id=listing_id,
                images=[],
                expires_in_seconds=self.signed_url_expiry,
            )

        rows = response.data or []
        if not rows:
            return ListingImagesResponse(
                listing_id=listing_id,
                images=[],
                expires_in_seconds=self.signed_url_expiry,
            )

        # Collect valid storage paths and their metadata
        valid_records = [
            r for r in rows
            if isinstance(r, dict) and isinstance(r.get("storage_path"), str) and r["storage_path"].strip()
        ]
        storage_paths = [r["storage_path"] for r in valid_records]

        if not storage_paths:
            return ListingImagesResponse(
                listing_id=listing_id,
                images=[],
                expires_in_seconds=self.signed_url_expiry,
            )

        # Generate signed URLs in batch
        try:
            url_response = self.db.storage.from_(self.bucket_name).create_signed_urls(
                storage_paths,
                self.signed_url_expiry,
            )
        except Exception as err:
            logger.error("Failed to generate signed URLs for listing %s: %s", listing_id, err)
            return ListingImagesResponse(
                listing_id=listing_id,
                images=[],
                expires_in_seconds=self.signed_url_expiry,
            )

        url_items = url_response if isinstance(url_response, list) else getattr(url_response, "data", url_response)
        if not isinstance(url_items, list):
            url_items = []

        # Merge metadata with signed URLs
        signed_images: List[SignedImageURL] = []
        for idx, record in enumerate(valid_records):
            signed_url = ""
            if idx < len(url_items) and isinstance(url_items[idx], dict):
                signed_url = (
                    url_items[idx].get("signedURL")
                    or url_items[idx].get("signed_url")
                    or url_items[idx].get("signedUrl", "")
                )

            if signed_url:
                signed_images.append(SignedImageURL(
                    storage_path=record["storage_path"],
                    signed_url=signed_url,
                    is_primary=bool(record.get("is_primary", False)),
                    display_order=int(record.get("display_order", idx)),
                ))

        return ListingImagesResponse(
            listing_id=listing_id,
            images=signed_images,
            expires_in_seconds=self.signed_url_expiry,
        )

    # =============================================
    # Delete (Admin)
    # =============================================

    def delete_image(self, image_id: str) -> ImageDeleteResponse:
        """
        Delete an image from both car_images table and Supabase Storage.
        Admin-only operation.
        """
        # Step 1: Find the image record
        try:
            response = (
                self.db.table("car_images")
                .select("id, listing_id, storage_path, is_primary, display_order")
                .eq("id", image_id)
                .execute()
            )
        except Exception as err:
            logger.error("Failed to query image %s: %s", image_id, err)
            raise DatabaseOperationError("Failed to find image record.")

        rows = response.data or []
        if not rows:
            raise ImageNotFoundError(f"Image '{image_id}' not found.")

        record = rows[0]
        storage_path = record.get("storage_path", "")
        listing_id = record.get("listing_id")
        was_primary = bool(record.get("is_primary", False))

        # Step 2: Delete from car_images table
        try:
            self.db.table("car_images").delete().eq("id", image_id).execute()
        except Exception as err:
            logger.error("Failed to delete image record %s: %s", image_id, err)
            raise DatabaseOperationError("Failed to delete image record.")

        # Step 3: Delete from Storage (best-effort — record is already gone)
        if storage_path:
            try:
                self.db.storage.from_(self.bucket_name).remove([storage_path])
            except Exception as err:
                logger.warning(
                    "Failed to remove storage file %s after deleting record %s: %s. Manual cleanup may be needed.",
                    storage_path, image_id, err,
                )

        # Step 4: If the deleted image was primary, promote the next available image
        if was_primary and listing_id:
            try:
                remaining_res = (
                    self.db.table("car_images")
                    .select("id")
                    .eq("listing_id", listing_id)
                    .order("display_order")
                    .range(0, 0)
                    .execute()
                )
                remaining = remaining_res.data or []
                if remaining:
                    next_id = remaining[0]["id"]
                    self.db.table("car_images").update({"is_primary": True}).eq("id", next_id).execute()
                    logger.info("Promoted image %s to primary for listing %s", next_id, listing_id)
            except Exception as err:
                logger.warning("Failed to promote next image to primary for listing %s: %s", listing_id, err)

        return ImageDeleteResponse(
            image_id=image_id,
            storage_path=storage_path,
            message="Image deleted successfully.",
        )
