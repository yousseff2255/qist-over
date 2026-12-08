"""
Qest Awfar — Phase 5 Image Service Tests

Verifies:
- Image upload: validation (content type, file size, listing status, image count limit).
- Storage path generation: server-generated, never from client input.
- Compensating cleanup: orphaned storage file removed on DB failure.
- Signed URL generation: batch signed URLs for approved listings.
- Admin signed URLs: works for any listing status.
- Image deletion: removes from both DB and Storage.
- Error handling: graceful degradation when Storage SDK fails.
- Schema validation: filename sanitization, content type restriction.
- Integration with existing listing and admin services.

Compatible with pytest and standard unittest.
"""

import unittest
from unittest.mock import MagicMock, patch, PropertyMock
from uuid import uuid4

from pydantic import ValidationError

from app.schemas.images import (
    ALLOWED_CONTENT_TYPES,
    MAX_FILE_SIZE_BYTES,
    MAX_IMAGES_PER_LISTING,
    ImageUploadRequest,
    ImageUploadResponse,
    ListingImagesResponse,
    SignedImageURL,
    ImageDeleteResponse,
)
from app.services.images import (
    DatabaseOperationError,
    ImageLimitExceededError,
    ImageNotFoundError,
    ImageService,
    InvalidListingStatusError,
    ListingNotFoundError,
    StorageOperationError,
)


# ==========================================
# Mock helpers
# ==========================================

class MockPostgrestBuilder:
    """Reusable mock for Supabase PostgREST query builder."""
    def __init__(self, data=None, count=None, raise_on_execute=False, error_msg="DB error"):
        self._data = data if data is not None else []
        self._count = count if count is not None else len(self._data)
        self._raise_on_execute = raise_on_execute
        self._error_msg = error_msg

    def select(self, *args, **kwargs): return self
    def eq(self, *args, **kwargs): return self
    def order(self, *args, **kwargs): return self
    def range(self, *args, **kwargs): return self
    def insert(self, payload):
        self._insert_payload = payload
        return self
    def update(self, payload):
        self._update_payload = payload
        return self
    def delete(self): return self

    def execute(self):
        if self._raise_on_execute:
            raise Exception(self._error_msg)
        res = MagicMock()
        res.data = self._data
        res.count = self._count
        return res


class MockStorageBucket:
    """Mock for Supabase Storage bucket operations."""
    def __init__(self):
        self.uploaded_files = []
        self.removed_files = []
        self.signed_urls_requests = []
        self._upload_error = None
        self._remove_error = None
        self._signed_urls_response = None

    def upload(self, path, file, file_options=None):
        if self._upload_error:
            raise self._upload_error
        self.uploaded_files.append({"path": path, "file_size": len(file) if file else 0, "options": file_options})
        return MagicMock()

    def remove(self, paths):
        if self._remove_error:
            raise self._remove_error
        self.removed_files.extend(paths)
        return MagicMock()

    def create_signed_urls(self, paths, expires_in):
        self.signed_urls_requests.append({"paths": paths, "expires_in": expires_in})
        if self._signed_urls_response is not None:
            return self._signed_urls_response
        return [
            {"path": p, "signedURL": f"https://storage.example.com/signed/{p}?token=abc123"}
            for p in paths
        ]

    def create_signed_url(self, path, expires_in):
        return {"signedURL": f"https://storage.example.com/signed/{path}?token=abc123"}


def make_mock_db(
    listing_data=None,
    image_data=None,
    image_count=0,
    listing_error=False,
    image_insert_error=False,
):
    """Create a mock Supabase client with configurable table routing."""
    mock_db = MagicMock()
    storage_bucket = MockStorageBucket()
    mock_db.storage.from_ = MagicMock(return_value=storage_bucket)

    def table_router(name):
        if name == "listings":
            if listing_error:
                return MockPostgrestBuilder(raise_on_execute=True)
            data = listing_data if listing_data is not None else [{"id": "test-listing", "status": "pending_review"}]
            return MockPostgrestBuilder(data=data)
        elif name == "car_images":
            if image_insert_error:
                return MockPostgrestBuilder(raise_on_execute=True, error_msg="Insert failed")
            data = image_data if image_data is not None else []
            return MockPostgrestBuilder(data=data, count=image_count)
        return MockPostgrestBuilder()

    mock_db.table.side_effect = table_router
    return mock_db, storage_bucket


# ==========================================
# Schema Validation Tests
# ==========================================

class TestImageSchemaValidation(unittest.TestCase):
    """Tests for Pydantic image schemas."""

    def test_valid_jpeg_content_type(self):
        req = ImageUploadRequest(filename="photo.jpg", content_type="image/jpeg")
        self.assertEqual(req.content_type, "image/jpeg")

    def test_valid_png_content_type(self):
        req = ImageUploadRequest(filename="photo.png", content_type="image/png")
        self.assertEqual(req.content_type, "image/png")

    def test_valid_webp_content_type(self):
        req = ImageUploadRequest(filename="photo.webp", content_type="image/webp")
        self.assertEqual(req.content_type, "image/webp")

    def test_invalid_content_type_rejected(self):
        with self.assertRaises(ValidationError):
            ImageUploadRequest(filename="doc.pdf", content_type="application/pdf")

    def test_gif_content_type_rejected(self):
        with self.assertRaises(ValidationError):
            ImageUploadRequest(filename="anim.gif", content_type="image/gif")

    def test_content_type_case_insensitive(self):
        req = ImageUploadRequest(filename="photo.jpg", content_type="IMAGE/JPEG")
        self.assertEqual(req.content_type, "image/jpeg")

    def test_filename_path_traversal_rejected(self):
        with self.assertRaises(ValidationError):
            ImageUploadRequest(filename="../../../etc/passwd", content_type="image/jpeg")

    def test_filename_backslash_rejected(self):
        with self.assertRaises(ValidationError):
            ImageUploadRequest(filename="..\\secret.jpg", content_type="image/jpeg")

    def test_filename_null_byte_rejected(self):
        with self.assertRaises(ValidationError):
            ImageUploadRequest(filename="photo\x00.jpg", content_type="image/jpeg")

    def test_empty_filename_rejected(self):
        with self.assertRaises(ValidationError):
            ImageUploadRequest(filename="", content_type="image/jpeg")

    def test_blank_filename_rejected(self):
        with self.assertRaises(ValidationError):
            ImageUploadRequest(filename="   ", content_type="image/jpeg")

    def test_is_primary_defaults_false(self):
        req = ImageUploadRequest(filename="photo.jpg", content_type="image/jpeg")
        self.assertFalse(req.is_primary)

    def test_signed_image_url_model(self):
        img = SignedImageURL(
            storage_path="listings/abc/photo.jpg",
            signed_url="https://example.com/signed/photo.jpg",
            is_primary=True,
            display_order=0,
        )
        self.assertEqual(img.storage_path, "listings/abc/photo.jpg")
        self.assertTrue(img.is_primary)


# ==========================================
# Image Service — Upload Tests
# ==========================================

class TestImageUpload(unittest.TestCase):
    """Tests for ImageService.upload_image()."""

    def setUp(self):
        self.listing_id = str(uuid4())
        self.valid_bytes = b"\xff\xd8\xff\xe0" + b"\x00" * 1000  # Fake JPEG bytes

    @patch("app.services.images.settings")
    def test_upload_success(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        mock_db, storage_bucket = make_mock_db(
            listing_data=[{"id": self.listing_id, "status": "pending_review"}],
            image_data=[{"id": str(uuid4()), "listing_id": self.listing_id, "storage_path": "listings/test/img.jpg", "is_primary": False, "display_order": 0}],
            image_count=0,
        )

        service = ImageService(mock_db)
        result = service.upload_image(
            listing_id=self.listing_id,
            file_bytes=self.valid_bytes,
            content_type="image/jpeg",
            is_primary=False,
        )

        self.assertIsInstance(result, ImageUploadResponse)
        self.assertEqual(result.listing_id, self.listing_id)
        self.assertIn("listings/", result.storage_path)
        self.assertEqual(result.message, "Image uploaded successfully.")
        self.assertEqual(len(storage_bucket.uploaded_files), 1)

    @patch("app.services.images.settings")
    def test_upload_to_non_pending_listing_rejected(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        mock_db, _ = make_mock_db(
            listing_data=[{"id": self.listing_id, "status": "approved"}],
        )

        service = ImageService(mock_db)
        with self.assertRaises(InvalidListingStatusError):
            service.upload_image(
                listing_id=self.listing_id,
                file_bytes=self.valid_bytes,
                content_type="image/jpeg",
            )

    @patch("app.services.images.settings")
    def test_upload_to_nonexistent_listing_rejected(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        mock_db, _ = make_mock_db(listing_data=[])

        service = ImageService(mock_db)
        with self.assertRaises(ListingNotFoundError):
            service.upload_image(
                listing_id="non-existent",
                file_bytes=self.valid_bytes,
                content_type="image/jpeg",
            )

    @patch("app.services.images.settings")
    def test_upload_exceeds_max_images_rejected(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        mock_db, _ = make_mock_db(
            listing_data=[{"id": self.listing_id, "status": "pending_review"}],
            image_count=MAX_IMAGES_PER_LISTING,
        )

        service = ImageService(mock_db)
        with self.assertRaises(ImageLimitExceededError):
            service.upload_image(
                listing_id=self.listing_id,
                file_bytes=self.valid_bytes,
                content_type="image/jpeg",
            )

    @patch("app.services.images.settings")
    def test_upload_exceeds_max_file_size_rejected(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        mock_db, _ = make_mock_db(
            listing_data=[{"id": self.listing_id, "status": "pending_review"}],
            image_count=0,
        )

        oversized = b"\x00" * (MAX_FILE_SIZE_BYTES + 1)
        service = ImageService(mock_db)
        with self.assertRaises(ValueError) as ctx:
            service.upload_image(
                listing_id=self.listing_id,
                file_bytes=oversized,
                content_type="image/jpeg",
            )
        self.assertIn("exceeds maximum", str(ctx.exception))

    @patch("app.services.images.settings")
    def test_upload_empty_file_rejected(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        mock_db, _ = make_mock_db(
            listing_data=[{"id": self.listing_id, "status": "pending_review"}],
            image_count=0,
        )

        service = ImageService(mock_db)
        with self.assertRaises(ValueError) as ctx:
            service.upload_image(
                listing_id=self.listing_id,
                file_bytes=b"",
                content_type="image/jpeg",
            )
        self.assertIn("empty", str(ctx.exception))

    @patch("app.services.images.settings")
    def test_upload_storage_failure_raises_error(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        mock_db, storage_bucket = make_mock_db(
            listing_data=[{"id": self.listing_id, "status": "pending_review"}],
            image_count=0,
        )
        storage_bucket._upload_error = Exception("Storage unavailable")

        service = ImageService(mock_db)
        with self.assertRaises(StorageOperationError):
            service.upload_image(
                listing_id=self.listing_id,
                file_bytes=self.valid_bytes,
                content_type="image/jpeg",
            )

    @patch("app.services.images.settings")
    def test_upload_db_failure_cleans_up_storage(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        # Build a mock where listings returns data but car_images insert fails
        mock_db = MagicMock()
        storage_bucket = MockStorageBucket()
        mock_db.storage.from_ = MagicMock(return_value=storage_bucket)

        call_count = {"car_images": 0}

        def table_router(name):
            if name == "listings":
                return MockPostgrestBuilder(data=[{"id": self.listing_id, "status": "pending_review"}])
            elif name == "car_images":
                call_count["car_images"] += 1
                if call_count["car_images"] == 1:
                    # First call: count query — returns 0
                    return MockPostgrestBuilder(data=[], count=0)
                else:
                    # Second call: insert — fails
                    return MockPostgrestBuilder(raise_on_execute=True, error_msg="Insert failed")
            return MockPostgrestBuilder()

        mock_db.table.side_effect = table_router

        service = ImageService(mock_db)
        with self.assertRaises(DatabaseOperationError):
            service.upload_image(
                listing_id=self.listing_id,
                file_bytes=self.valid_bytes,
                content_type="image/jpeg",
            )

        # Verify Storage file was uploaded then cleaned up
        self.assertEqual(len(storage_bucket.uploaded_files), 1)
        self.assertEqual(len(storage_bucket.removed_files), 1)

    @patch("app.services.images.settings")
    def test_storage_path_is_server_generated(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        mock_db, _ = make_mock_db(
            listing_data=[{"id": self.listing_id, "status": "pending_review"}],
            image_data=[{"id": "img-1", "listing_id": self.listing_id, "storage_path": "test.jpg", "is_primary": False, "display_order": 0}],
            image_count=0,
        )

        service = ImageService(mock_db)
        result = service.upload_image(
            listing_id=self.listing_id,
            file_bytes=self.valid_bytes,
            content_type="image/png",
        )

        # Path must start with listings/{listing_id}/ and end with .png
        self.assertTrue(result.storage_path.startswith(f"listings/{self.listing_id}/"))
        self.assertTrue(result.storage_path.endswith(".png"))
        # Must NOT contain any user-supplied filename
        self.assertNotIn("photo", result.storage_path)

    @patch("app.services.images.settings")
    def test_upload_concurrent_race_condition_rolls_back(self, mock_settings):
        """If concurrent uploads cause total images to exceed 10, the excess is rolled back."""
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        mock_db = MagicMock()
        storage_bucket = MockStorageBucket()
        mock_db.storage.from_ = MagicMock(return_value=storage_bucket)

        count_calls = [0]

        def table_router(name):
            if name == "listings":
                return MockPostgrestBuilder(data=[{"id": self.listing_id, "status": "pending_review"}])
            elif name == "car_images":
                count_calls[0] += 1
                if count_calls[0] == 1:
                    # Pre-upload check: 9 images
                    return MockPostgrestBuilder(data=[], count=9)
                elif count_calls[0] == 2:
                    # Pre-insert check: 9 images
                    return MockPostgrestBuilder(data=[], count=9)
                elif count_calls[0] == 3:
                    # Insert execution: succeeds
                    return MockPostgrestBuilder(data=[{"id": "excess-img-id", "listing_id": self.listing_id}])
                else:
                    # Post-insert check: another concurrent request also inserted -> count is now 11 (> 10)
                    return MockPostgrestBuilder(data=[], count=11)
            return MockPostgrestBuilder()

        mock_db.table.side_effect = table_router

        service = ImageService(mock_db)
        with self.assertRaises(ImageLimitExceededError):
            service.upload_image(
                listing_id=self.listing_id,
                file_bytes=self.valid_bytes,
                content_type="image/jpeg",
            )

        # Storage file was uploaded, but rolled back and removed
        self.assertEqual(len(storage_bucket.uploaded_files), 1)
        self.assertEqual(len(storage_bucket.removed_files), 1)


# ==========================================
# Image Service — Signed URL Tests
# ==========================================

class TestSignedURLGeneration(unittest.TestCase):
    """Tests for signed URL generation."""

    @patch("app.services.images.settings")
    def test_get_listing_images_with_urls(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        listing_id = str(uuid4())
        image_records = [
            {"id": "img-1", "listing_id": listing_id, "storage_path": "listings/test/front.jpg", "is_primary": True, "display_order": 0},
            {"id": "img-2", "listing_id": listing_id, "storage_path": "listings/test/side.jpg", "is_primary": False, "display_order": 1},
        ]

        mock_db = MagicMock()
        storage_bucket = MockStorageBucket()
        mock_db.storage.from_ = MagicMock(return_value=storage_bucket)
        mock_db.table.return_value = MockPostgrestBuilder(data=image_records, count=2)

        service = ImageService(mock_db)
        result = service.get_listing_images_with_urls(listing_id)

        self.assertIsInstance(result, ListingImagesResponse)
        self.assertEqual(result.listing_id, listing_id)
        self.assertEqual(len(result.images), 2)
        self.assertTrue(result.images[0].signed_url.startswith("https://"))
        self.assertEqual(result.expires_in_seconds, 3600)

    @patch("app.services.images.settings")
    def test_signed_urls_empty_when_no_images(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        listing_id = str(uuid4())
        mock_db = MagicMock()
        mock_db.table.return_value = MockPostgrestBuilder(data=[], count=0)

        service = ImageService(mock_db)
        result = service.get_listing_images_with_urls(listing_id)

        self.assertEqual(len(result.images), 0)

    @patch("app.services.images.settings")
    def test_signed_urls_graceful_on_storage_error(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        listing_id = str(uuid4())
        image_records = [
            {"id": "img-1", "listing_id": listing_id, "storage_path": "listings/test/front.jpg", "is_primary": True, "display_order": 0},
        ]

        mock_db = MagicMock()
        storage_bucket = MockStorageBucket()
        storage_bucket._signed_urls_response = None
        # Override create_signed_urls to raise
        original_create = storage_bucket.create_signed_urls
        storage_bucket.create_signed_urls = MagicMock(side_effect=Exception("Storage down"))
        mock_db.storage.from_ = MagicMock(return_value=storage_bucket)
        mock_db.table.return_value = MockPostgrestBuilder(data=image_records, count=1)

        service = ImageService(mock_db)
        result = service.get_listing_images_with_urls(listing_id)

        # Should return empty images list, not crash
        self.assertIsInstance(result, ListingImagesResponse)
        self.assertEqual(len(result.images), 0)

    @patch("app.services.images.settings")
    def test_get_signed_urls_for_listing_batch(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        listing_id = str(uuid4())
        paths = ["listings/test/a.jpg", "listings/test/b.jpg", "listings/test/c.jpg"]

        mock_db = MagicMock()
        storage_bucket = MockStorageBucket()
        mock_db.storage.from_ = MagicMock(return_value=storage_bucket)

        service = ImageService(mock_db)
        result = service.get_signed_urls_for_listing(listing_id, paths)

        self.assertEqual(len(result), 3)
        for img in result:
            self.assertIsInstance(img, SignedImageURL)
            self.assertTrue(img.signed_url.startswith("https://"))

        # Verify batch call was made
        self.assertEqual(len(storage_bucket.signed_urls_requests), 1)
        self.assertEqual(storage_bucket.signed_urls_requests[0]["paths"], paths)

    @patch("app.services.images.settings")
    def test_get_signed_urls_empty_paths(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        mock_db = MagicMock()
        service = ImageService(mock_db)
        result = service.get_signed_urls_for_listing("listing-1", [])
        self.assertEqual(result, [])


# ==========================================
# Image Service — Delete Tests
# ==========================================

class TestImageDelete(unittest.TestCase):
    """Tests for ImageService.delete_image()."""

    @patch("app.services.images.settings")
    def test_delete_image_success(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        image_id = str(uuid4())
        storage_path = "listings/test/photo.jpg"

        mock_db = MagicMock()
        storage_bucket = MockStorageBucket()
        mock_db.storage.from_ = MagicMock(return_value=storage_bucket)
        mock_db.table.return_value = MockPostgrestBuilder(
            data=[{"id": image_id, "listing_id": "listing-1", "storage_path": storage_path}]
        )

        service = ImageService(mock_db)
        result = service.delete_image(image_id)

        self.assertIsInstance(result, ImageDeleteResponse)
        self.assertEqual(result.image_id, image_id)
        self.assertEqual(result.storage_path, storage_path)
        self.assertIn(storage_path, storage_bucket.removed_files)

    @patch("app.services.images.settings")
    def test_delete_nonexistent_image_raises_404(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        mock_db = MagicMock()
        mock_db.table.return_value = MockPostgrestBuilder(data=[])

        service = ImageService(mock_db)
        with self.assertRaises(ImageNotFoundError):
            service.delete_image("non-existent-id")

    @patch("app.services.images.settings")
    def test_delete_primary_image_promotes_next_image(self, mock_settings):
        """Deleting a primary image promotes the next remaining image to primary."""
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        image_id = "img-primary"
        storage_path = "listings/test/primary.jpg"

        mock_db = MagicMock()
        storage_bucket = MockStorageBucket()
        mock_db.storage.from_ = MagicMock(return_value=storage_bucket)

        call_step = [0]
        update_calls = []

        class TrackingPostgrestBuilder(MockPostgrestBuilder):
            def update(self, payload):
                update_calls.append(payload)
                return self

        def table_router(name):
            if name == "car_images":
                call_step[0] += 1
                if call_step[0] == 1:
                    # Select target image (which is primary)
                    return TrackingPostgrestBuilder(data=[{
                        "id": image_id,
                        "listing_id": "listing-1",
                        "storage_path": storage_path,
                        "is_primary": True,
                        "display_order": 0,
                    }])
                elif call_step[0] == 2:
                    # Delete target image
                    return TrackingPostgrestBuilder(data=[])
                elif call_step[0] == 3:
                    # Select remaining images
                    return TrackingPostgrestBuilder(data=[{"id": "img-secondary"}])
                else:
                    # Update is_primary = True on remaining image
                    return TrackingPostgrestBuilder(data=[{"id": "img-secondary", "is_primary": True}])
            return TrackingPostgrestBuilder()

        mock_db.table.side_effect = table_router

        service = ImageService(mock_db)
        result = service.delete_image(image_id)

        self.assertEqual(result.image_id, image_id)
        # Verify next image was promoted to primary
        self.assertTrue(any(u.get("is_primary") is True for u in update_calls))


# ==========================================
# Listings Service — Signed URL Integration Tests
# ==========================================

class TestListingsServiceSignedURLs(unittest.TestCase):
    """Tests that the listings service returns signed URLs for approved listings."""

    @patch("app.services.listings.settings")
    def test_extract_sorted_images_returns_signed_urls_for_approved(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        from app.services.listings import ListingService

        mock_db = MagicMock()
        storage_bucket = MockStorageBucket()
        mock_db.storage.from_ = MagicMock(return_value=storage_bucket)

        service = ListingService(mock_db)

        listing_data = {
            "status": "approved",
            "car_images": [
                {"storage_path": "listings/abc/front.jpg", "is_primary": True, "display_order": 0},
                {"storage_path": "listings/abc/side.jpg", "is_primary": False, "display_order": 1},
            ],
        }

        result = service._extract_sorted_images(listing_data)

        # Should return signed URLs, not raw paths
        self.assertEqual(len(result), 2)
        self.assertTrue(result[0].startswith("https://storage.example.com/signed/"))
        self.assertTrue(result[1].startswith("https://storage.example.com/signed/"))

    @patch("app.services.listings.settings")
    def test_extract_sorted_images_returns_empty_for_non_approved(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        from app.services.listings import ListingService

        mock_db = MagicMock()
        service = ListingService(mock_db)

        listing_data = {
            "status": "pending_review",
            "car_images": [
                {"storage_path": "listings/abc/front.jpg", "is_primary": True, "display_order": 0},
            ],
        }

        result = service._extract_sorted_images(listing_data)

        # Non-approved listings must never return raw storage paths
        self.assertEqual(result, [])

    @patch("app.services.listings.settings")
    def test_extract_sorted_images_returns_empty_on_storage_error(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        from app.services.listings import ListingService

        mock_db = MagicMock()
        mock_db.storage.from_.return_value.create_signed_urls.side_effect = Exception("Network error")

        service = ListingService(mock_db)

        listing_data = {
            "status": "approved",
            "car_images": [
                {"storage_path": "listings/abc/front.jpg", "is_primary": True, "display_order": 0},
            ],
        }

        result = service._extract_sorted_images(listing_data)

        # Must return empty list, never fall back to raw storage paths
        self.assertEqual(result, [])


# ==========================================
# Admin Service — Signed URL Integration Tests
# ==========================================

class TestAdminServiceSignedURLs(unittest.TestCase):
    """Tests that the admin service returns signed URLs."""

    @patch("app.services.admin.settings")
    def test_admin_extract_images_returns_signed_urls(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        from app.services.admin import AdminListingService

        mock_db = MagicMock()
        storage_bucket = MockStorageBucket()
        mock_db.storage.from_ = MagicMock(return_value=storage_bucket)

        service = AdminListingService(mock_db)

        raw_data = {
            "car_images": [
                {"storage_path": "listings/abc/front.jpg", "is_primary": True, "display_order": 0},
                {"storage_path": "listings/abc/back.jpg", "is_primary": False, "display_order": 1},
            ],
        }

        result = service._extract_images(raw_data)

        self.assertEqual(len(result), 2)
        self.assertTrue(result[0].startswith("https://storage.example.com/signed/"))

    @patch("app.services.admin.settings")
    def test_admin_extract_images_returns_empty_on_error(self, mock_settings):
        mock_settings.storage_bucket = "car-listings-private"
        mock_settings.signed_url_expiry_seconds = 3600

        from app.services.admin import AdminListingService

        mock_db = MagicMock()
        mock_db.storage.from_.return_value.create_signed_urls.side_effect = Exception("Storage down")

        service = AdminListingService(mock_db)

        raw_data = {
            "car_images": [
                {"storage_path": "listings/abc/front.jpg", "is_primary": True, "display_order": 0},
            ],
        }

        result = service._extract_images(raw_data)

        # Must return empty list, never fall back to raw storage paths
        self.assertEqual(result, [])


# ==========================================
# API Route Tests
# ==========================================

class TestImageAPIRoutes(unittest.TestCase):
    """Tests for image API route handlers."""

    def test_route_upload_401_for_missing_token_or_admin(self):
        from app.api.routes.images import upload_listing_image
        from fastapi import HTTPException

        mock_service = MagicMock()
        mock_file = MagicMock()
        mock_file.content_type = "image/jpeg"

        with self.assertRaises(HTTPException) as ctx:
            upload_listing_image(
                listing_id="listing-123",
                file=mock_file,
                is_primary=False,
                upload_token=None,
                service=mock_service,
            )
        self.assertEqual(ctx.exception.status_code, 401)
        self.assertIn("Upload authorization required", ctx.exception.detail)

    def test_route_upload_403_for_invalid_token(self):
        from app.api.routes.images import upload_listing_image
        from fastapi import HTTPException

        mock_service = MagicMock()
        mock_file = MagicMock()
        mock_file.content_type = "image/jpeg"

        with self.assertRaises(HTTPException) as ctx:
            upload_listing_image(
                listing_id="listing-123",
                file=mock_file,
                is_primary=False,
                upload_token="invalid.malformed.token",
                service=mock_service,
            )
        self.assertEqual(ctx.exception.status_code, 403)
        self.assertIn("Invalid or expired", ctx.exception.detail)

    def test_route_upload_403_for_token_mismatch(self):
        from app.api.routes.images import upload_listing_image
        from app.core.security import generate_upload_token
        from fastapi import HTTPException

        # Generate token for listing-A, but attempt upload to listing-B
        token_for_a = generate_upload_token("listing-A")
        mock_service = MagicMock()
        mock_file = MagicMock()
        mock_file.content_type = "image/jpeg"

        with self.assertRaises(HTTPException) as ctx:
            upload_listing_image(
                listing_id="listing-B",
                file=mock_file,
                is_primary=False,
                upload_token=token_for_a,
                service=mock_service,
            )
        self.assertEqual(ctx.exception.status_code, 403)
        self.assertIn("Invalid or expired", ctx.exception.detail)

    def test_route_upload_404_for_missing_listing(self):
        from app.api.routes.images import upload_listing_image
        from app.core.security import generate_upload_token
        from fastapi import HTTPException

        lid = "missing"
        valid_token = generate_upload_token(lid)
        mock_service = MagicMock()
        mock_service.upload_image.side_effect = ListingNotFoundError("Listing not found.")

        mock_file = MagicMock()
        mock_file.content_type = "image/jpeg"
        mock_file.file.read.return_value = b"\xff\xd8" + b"\x00" * 100

        with self.assertRaises(HTTPException) as ctx:
            upload_listing_image(
                listing_id=lid,
                file=mock_file,
                is_primary=False,
                upload_token=valid_token,
                service=mock_service,
            )
        self.assertEqual(ctx.exception.status_code, 404)

    def test_route_upload_409_for_wrong_status(self):
        from app.api.routes.images import upload_listing_image
        from app.core.security import generate_upload_token
        from fastapi import HTTPException

        lid = "test-status"
        valid_token = generate_upload_token(lid)
        mock_service = MagicMock()
        mock_service.upload_image.side_effect = InvalidListingStatusError("Wrong status.")

        mock_file = MagicMock()
        mock_file.content_type = "image/jpeg"
        mock_file.file.read.return_value = b"\xff\xd8" + b"\x00" * 100

        with self.assertRaises(HTTPException) as ctx:
            upload_listing_image(
                listing_id=lid,
                file=mock_file,
                is_primary=False,
                upload_token=valid_token,
                service=mock_service,
            )
        self.assertEqual(ctx.exception.status_code, 409)

    def test_route_upload_409_for_image_limit(self):
        from app.api.routes.images import upload_listing_image
        from app.core.security import generate_upload_token
        from fastapi import HTTPException

        lid = "test-limit"
        valid_token = generate_upload_token(lid)
        mock_service = MagicMock()
        mock_service.upload_image.side_effect = ImageLimitExceededError("Max images reached.")

        mock_file = MagicMock()
        mock_file.content_type = "image/jpeg"
        mock_file.file.read.return_value = b"\xff\xd8" + b"\x00" * 100

        with self.assertRaises(HTTPException) as ctx:
            upload_listing_image(
                listing_id=lid,
                file=mock_file,
                is_primary=False,
                upload_token=valid_token,
                service=mock_service,
            )
        self.assertEqual(ctx.exception.status_code, 409)

    def test_route_upload_422_for_invalid_content_type(self):
        from app.api.routes.images import upload_listing_image
        from app.core.security import generate_upload_token
        from fastapi import HTTPException

        lid = "test-type"
        valid_token = generate_upload_token(lid)
        mock_service = MagicMock()

        mock_file = MagicMock()
        mock_file.content_type = "application/pdf"
        mock_file.file.read.return_value = b"\x00" * 100

        with self.assertRaises(HTTPException) as ctx:
            upload_listing_image(
                listing_id=lid,
                file=mock_file,
                is_primary=False,
                upload_token=valid_token,
                service=mock_service,
            )
        self.assertEqual(ctx.exception.status_code, 422)

    def test_route_delete_404_for_missing_image(self):
        from app.api.routes.images import delete_image
        from app.core.security import AuthenticatedUser
        from fastapi import HTTPException

        mock_service = MagicMock()
        mock_service.delete_image.side_effect = ImageNotFoundError("Image not found.")
        admin_user = AuthenticatedUser(id="admin-1", email="admin@test.com", role="admin")

        with self.assertRaises(HTTPException) as ctx:
            delete_image(
                image_id="missing",
                admin_user=admin_user,
                service=mock_service,
            )
        self.assertEqual(ctx.exception.status_code, 404)

    def test_route_upload_success(self):
        from app.api.routes.images import upload_listing_image
        from app.core.security import generate_upload_token

        listing_id = str(uuid4())
        valid_token = generate_upload_token(listing_id)
        mock_service = MagicMock()
        mock_service.upload_image.return_value = ImageUploadResponse(
            image_id="img-1",
            storage_path=f"listings/{listing_id}/photo.jpg",
            listing_id=listing_id,
            is_primary=False,
            display_order=0,
        )

        mock_file = MagicMock()
        mock_file.content_type = "image/jpeg"
        mock_file.file.read.return_value = b"\xff\xd8" + b"\x00" * 100

        result = upload_listing_image(
            listing_id=listing_id,
            file=mock_file,
            is_primary=False,
            upload_token=valid_token,
            service=mock_service,
        )

        self.assertIsInstance(result, ImageUploadResponse)
        self.assertEqual(result.listing_id, listing_id)
        mock_service.upload_image.assert_called_once()

    def test_route_upload_success_with_header_token(self):
        from app.api.routes.images import upload_listing_image
        from app.core.security import generate_upload_token

        listing_id = str(uuid4())
        valid_token = generate_upload_token(listing_id)
        mock_service = MagicMock()
        mock_service.upload_image.return_value = ImageUploadResponse(
            image_id="img-2",
            storage_path=f"listings/{listing_id}/photo2.jpg",
            listing_id=listing_id,
            is_primary=True,
            display_order=0,
        )

        mock_file = MagicMock()
        mock_file.content_type = "image/png"
        mock_file.file.read.return_value = b"\x89PNG\r\n\x1a\n" + b"\x00" * 100

        result = upload_listing_image(
            listing_id=listing_id,
            file=mock_file,
            is_primary=True,
            upload_token=None,
            x_upload_token=valid_token,
            service=mock_service,
        )

        self.assertIsInstance(result, ImageUploadResponse)
        self.assertEqual(result.listing_id, listing_id)
        self.assertTrue(result.is_primary)

    def test_route_upload_success_with_admin_credentials(self):
        from app.api.routes.images import upload_listing_image
        from fastapi.security import HTTPAuthorizationCredentials

        listing_id = str(uuid4())
        mock_service = MagicMock()
        # Mock admin auth
        user_mock = MagicMock(id="admin-uuid", email="admin@test.com")
        mock_service.db.auth.get_user.return_value = MagicMock(user=user_mock)
        mock_service.db.table.return_value = MockPostgrestBuilder(data=[{"id": "admin-uuid", "role": "admin"}])

        mock_service.upload_image.return_value = ImageUploadResponse(
            image_id="img-admin",
            storage_path=f"listings/{listing_id}/admin.jpg",
            listing_id=listing_id,
            is_primary=False,
            display_order=1,
        )

        mock_file = MagicMock()
        mock_file.content_type = "image/jpeg"
        mock_file.file.read.return_value = b"\xff\xd8" + b"\x00" * 100

        creds = HTTPAuthorizationCredentials(scheme="Bearer", credentials="valid-admin-token")
        result = upload_listing_image(
            listing_id=listing_id,
            file=mock_file,
            is_primary=False,
            upload_token=None,
            credentials=creds,
            service=mock_service,
        )

        self.assertIsInstance(result, ImageUploadResponse)
        self.assertEqual(result.listing_id, listing_id)


if __name__ == "__main__":
    unittest.main()
