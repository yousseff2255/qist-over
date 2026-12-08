"""
Qest Awfar Image API Routes — Phase 5

Endpoints for car listing image management:
- POST /api/v1/listings/{listing_id}/images  — Upload image (guest, pending_review only)
- GET  /api/v1/listings/{listing_id}/images  — Get signed URLs (public: approved only, admin: any)
- DELETE /api/v1/admin/images/{image_id}     — Delete image (admin only)

SECURITY:
- Private bucket: images are never publicly accessible without signed URLs.
- Upload restricted to pending_review listings only.
- Public signed URLs only for approved listings.
- Admin gets signed URLs for any listing status.
- File size enforced (5 MB max), content type restricted (JPEG/PNG/WebP).
"""

import logging
from typing import Any, Optional
from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, Security, UploadFile, status
from fastapi.params import Param
from fastapi.security import HTTPAuthorizationCredentials

try:
    from supabase import Client
except ImportError:
    Client = Any

from app.core.security import AuthenticatedUser, get_current_user, require_admin, security_bearer, verify_upload_token
from app.db.supabase import get_supabase_client
from app.schemas.images import (
    ALLOWED_CONTENT_TYPES,
    MAX_FILE_SIZE_BYTES,
    MAX_IMAGES_PER_LISTING,
    ImageDeleteResponse,
    ImageUploadResponse,
    ListingImagesResponse,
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

logger = logging.getLogger(__name__)

router = APIRouter(tags=["images"])


def get_image_service(db: Client = Depends(get_supabase_client)) -> ImageService:
    """Dependency provider for ImageService."""
    return ImageService(db)


# ==========================================
# Guest/Public: Upload Image
# ==========================================

@router.post(
    "/listings/{listing_id}/images",
    response_model=ImageUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload Listing Image",
    description=(
        "Upload a car image for a pending_review listing. "
        "Requires valid upload_token from guest submission (via Form field or X-Upload-Token header) "
        "or an authenticated admin Bearer token. "
        f"Max {MAX_IMAGES_PER_LISTING} images per listing, "
        f"max {MAX_FILE_SIZE_BYTES // (1024*1024)} MB per file. "
        "Accepted formats: JPEG, PNG, WebP."
    ),
)
def upload_listing_image(
    listing_id: str,
    file: UploadFile = File(..., description="Image file (JPEG, PNG, or WebP)"),
    is_primary: bool = Form(False, description="Mark as primary thumbnail"),
    upload_token: Optional[str] = Form(None, description="Upload token returned upon listing creation"),
    x_upload_token: Optional[str] = Header(None, alias="X-Upload-Token", description="Upload token in header"),
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security_bearer),
    service: ImageService = Depends(get_image_service),
):
    """
    Upload a car image for a listing.

    - Only listings with status = pending_review accept uploads.
    - Requires authorization: either a valid upload_token matching the listing_id,
      or an authenticated admin user.
    - Content type is validated from the uploaded file's declared type.
    - File size is validated after reading (max 5 MB).
    - Storage path is server-generated; client filename is ignored for storage.
    """
    # Authorization verification:
    # 1. Check upload token (guest seller flow)
    # 2. Check admin credentials (admin moderator flow)
    def _clean_param(v: Any) -> Optional[str]:
        return None if isinstance(v, Param) or v is None else str(v).strip()

    token_val = _clean_param(x_upload_token) or _clean_param(upload_token)
    has_creds = bool(credentials and hasattr(credentials, "credentials") and credentials.credentials)

    is_authorized = False

    if token_val:
        if verify_upload_token(listing_id, token_val):
            is_authorized = True
        else:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Invalid or expired upload authorization token.",
            )
    elif has_creds:
        try:
            auth_user = get_current_user(credentials=credentials, db=service.db)
            if auth_user.is_admin or service.is_listing_owner(listing_id, auth_user.id):
                is_authorized = True
            else:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Not authorized to upload images for this listing.",
                )
        except HTTPException:
            raise
        except Exception:
            pass

    if not is_authorized:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Upload authorization required: provide a valid upload_token or admin credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Validate content type
    content_type = (file.content_type or "").strip().lower()
    if content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                f"Unsupported file type '{content_type}'. "
                f"Allowed: {', '.join(sorted(ALLOWED_CONTENT_TYPES))}"
            ),
        )

    # Read file bytes
    try:
        file_bytes = file.file.read()
    except Exception as err:
        logger.error("Failed to read uploaded file: %s", err)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Failed to read uploaded file.",
        )

    # Delegate to service
    try:
        return service.upload_image(
            listing_id=listing_id,
            file_bytes=file_bytes,
            content_type=content_type,
            is_primary=is_primary,
        )
    except ListingNotFoundError as err:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(err))
    except InvalidListingStatusError as err:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(err))
    except ImageLimitExceededError as err:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(err))
    except ValueError as err:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(err))
    except StorageOperationError as err:
        logger.error("Storage error uploading image for listing %s: %s", listing_id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to store image. Please try again.",
        )
    except DatabaseOperationError as err:
        logger.error("Database error during image upload for listing %s: %s", listing_id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to register image. Please try again.",
        )


# ==========================================
# Public: Get Signed Image URLs (approved only)
# ==========================================

@router.get(
    "/listings/{listing_id}/images",
    response_model=ListingImagesResponse,
    summary="Get Listing Images (Public)",
    description="Get signed URLs for all images of an approved listing.",
)
def get_listing_images(
    listing_id: str,
    service: ImageService = Depends(get_image_service),
):
    """
    Get signed image URLs for a public listing.

    Only returns images for listings with status = approved.
    Returns 404 if listing does not exist or is not approved.
    """
    # Verify listing exists and is approved
    try:
        service._verify_listing_exists_and_status(listing_id, ["approved"])
    except ListingNotFoundError as err:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(err))
    except InvalidListingStatusError:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Listing not found.",
        )
    except DatabaseOperationError as err:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to verify listing.",
        )

    return service.get_listing_images_with_urls(listing_id)


# ==========================================
# Admin: Get Signed Image URLs (any status)
# ==========================================

@router.get(
    "/admin/listings/{listing_id}/images",
    response_model=ListingImagesResponse,
    summary="Get Listing Images (Admin)",
    description="Get signed URLs for all images of any listing, regardless of status. Admin only.",
    tags=["admin"],
)
def get_admin_listing_images(
    listing_id: str,
    admin_user: AuthenticatedUser = Depends(require_admin),
    service: ImageService = Depends(get_image_service),
):
    """
    Get signed image URLs for admin review. Works for any listing status.
    """
    # Verify listing exists (any status allowed)
    try:
        response = service.db.table("listings").select("id").eq("id", listing_id).execute()
        if not (response.data or []):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Listing '{listing_id}' not found.",
            )
    except HTTPException:
        raise
    except Exception as err:
        logger.error("Failed to verify listing %s for admin: %s", listing_id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to verify listing.",
        )

    return service.get_listing_images_with_urls(listing_id)


# ==========================================
# Admin: Delete Image
# ==========================================

@router.delete(
    "/admin/images/{image_id}",
    response_model=ImageDeleteResponse,
    summary="Delete Image (Admin)",
    description="Delete an image from storage and database. Admin only.",
    tags=["admin"],
)
def delete_image(
    image_id: str,
    admin_user: AuthenticatedUser = Depends(require_admin),
    service: ImageService = Depends(get_image_service),
):
    """Delete a car image. Removes from both Supabase Storage and car_images table."""
    try:
        return service.delete_image(image_id)
    except ImageNotFoundError as err:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(err))
    except DatabaseOperationError as err:
        logger.error("Failed to delete image %s: %s", image_id, err)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete image.",
        )
