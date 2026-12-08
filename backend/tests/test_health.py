"""
Qest Awfar Backend - Phase 1 Foundation Tests

Tests for basic health, root endpoint, and application configuration.
Compatible with both pytest and standard unittest.
"""

import unittest
from app.api.routes.health import health_check
from app.main import app


class TestHealth(unittest.TestCase):
    def test_health_endpoint_direct(self):
        """Test the health check endpoint returns expected status."""
        data = health_check()
        self.assertEqual(data["status"], "ok")
        self.assertIn("Qest Awfar backend is running", data["message"])

    def test_root_endpoint(self):
        """Test the root endpoint logic."""
        # Find root route from app routes
        root_endpoint = None
        for route in app.routes:
            if getattr(route, "path", None) == "/":
                root_endpoint = route.endpoint
                break
        self.assertIsNotNone(root_endpoint)
        data = root_endpoint()
        self.assertEqual(data["message"], "Qest Awfar API v1")

    def test_app_initialization(self):
        """Test that the FastAPI app is properly initialized."""
        self.assertIsNotNone(app)
        self.assertEqual(app.title, "Qest Awfar API")
        self.assertEqual(app.version, "1.0.0")


if __name__ == "__main__":
    unittest.main()
