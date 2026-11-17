
def test_user_registration(client):
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "testuser@example.com",
            "password": "TestPassword@123",
            "display_name": "Test User"
        }
    )

    assert response.status_code == 201

    data = response.json()

    assert data["email"] == "testuser@example.com"
    assert data["display_name"] == "Test User"
    assert "password_hash" not in data

def test_duplicate_email_registration(client):
    user_data = {
        "email": "duplicate@example.com",
        "password": "TestPassword@123",
        "display_name": "Test User"
    }

    first_response = client.post(
        "/api/v1/auth/register",
        json=user_data
    )

    second_response = client.post(
        "/api/v1/auth/register",
        json=user_data
    )

    assert first_response.status_code == 201
    assert second_response.status_code == 409
    assert second_response.json()["detail"] == (
        "An account with this email already exists"
    )

def test_user_login(client):
    # First register the user.
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "login@example.com",
            "password": "TestPassword@123",
            "display_name": "Login User"
        }
    )

    # Then log in with the same credentials.
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "login@example.com",
            "password": "TestPassword@123"
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert "access_token" in data
    assert data["token_type"] == "bearer"

def test_login_with_wrong_password(client):
    # Register a user.
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "wrongpass@example.com",
            "password": "CorrectPassword@123",
            "display_name": "Test User"
        }
    )

    # Attempt login with an incorrect password.
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "wrongpass@example.com",
            "password": "WrongPassword@123"
        }
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Incorrect email or password"

def test_access_profile_without_token(client):
    response = client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert response.json()["detail"] == (
        "Invalid or expired authentication token"
    )

def test_access_profile_with_valid_token(client):
    # Register a user.
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "profile@example.com",
            "password": "ProfilePassword@123",
            "display_name": "Profile User"
        }
    )

    # Log in and obtain an access token.
    login_response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "profile@example.com",
            "password": "ProfilePassword@123"
        }
    )

    token = login_response.json()["access_token"]

    # Access the protected profile endpoint.
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 200
    assert response.json()["email"] == "profile@example.com"
    assert response.json()["display_name"] == "Profile User"

def test_login_sets_refresh_cookie(client):
    # Register a user.
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "refresh_cookie@example.com",
            "password": "TestPassword@123",
            "display_name": "Refresh Cookie User",
        },
    )

    # Log in.
    response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "refresh_cookie@example.com",
            "password": "TestPassword@123",
        },
    )

    assert response.status_code == 200

    # Access token should be returned in the response body.
    data = response.json()
    assert "access_token" in data

    # Refresh token should NOT be returned in the response body.
    assert "refresh_token" not in data

    # Refresh token should be sent as an HttpOnly cookie.
    cookie_header = response.headers["set-cookie"]

    assert "refresh_token=" in cookie_header
    assert "httponly" in cookie_header.lower()
    assert "path=/api/v1/auth" in cookie_header.lower()

def test_refresh_access_token(client):
    # Register a user.
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "refresh@example.com",
            "password": "TestPassword@123",
            "display_name": "Refresh User",
        },
    )

    # Log in and obtain the refresh cookie.
    login_response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "refresh@example.com",
            "password": "TestPassword@123",
        },
    )

    assert login_response.status_code == 200

    old_refresh_token = login_response.cookies["refresh_token"]

    # Request a new access token.
    refresh_response = client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "http://localhost:5173"},
    )

    assert refresh_response.status_code == 200

    data = refresh_response.json()

    assert "access_token" in data
    assert data["token_type"] == "bearer"

    # A new refresh cookie should replace the old one.
    new_refresh_token = refresh_response.cookies["refresh_token"]

    assert new_refresh_token != old_refresh_token

def test_old_refresh_token_cannot_be_reused(client):
    # Register a user.
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "rotation@example.com",
            "password": "TestPassword@123",
            "display_name": "Rotation User",
        },
    )

    # Log in.
    login_response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "rotation@example.com",
            "password": "TestPassword@123",
        },
    )

    old_refresh_token = login_response.cookies["refresh_token"]

    # Rotate the refresh token.
    refresh_response = client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "http://localhost:5173"},
    )

    assert refresh_response.status_code == 200

    # Try using the old token again.
    reuse_response = client.post(
        "/api/v1/auth/refresh",
        cookies={"refresh_token": old_refresh_token},
        headers={"Origin": "http://localhost:5173"},
    )

    assert reuse_response.status_code == 401
    assert reuse_response.json()["detail"] == (
        "Invalid or expired refresh token"
    )

def test_logout_revokes_refresh_token(client):
    # Register a user.
    client.post(
        "/api/v1/auth/register",
        json={
            "email": "logout@example.com",
            "password": "TestPassword@123",
            "display_name": "Logout User",
        },
    )

    # Log in.
    login_response = client.post(
        "/api/v1/auth/login",
        json={
            "email": "logout@example.com",
            "password": "TestPassword@123",
            },
    )

    assert login_response.status_code == 200

    # Save the refresh token before logout.
    refresh_token = login_response.cookies["refresh_token"]

    # Log out.
    logout_response = client.post(
        "/api/v1/auth/logout",
        headers={"Origin": "http://localhost:5173"},
    )

    assert logout_response.status_code == 204

    # Try using the old refresh token after logout.
    refresh_response = client.post(
        "/api/v1/auth/refresh",
        cookies={"refresh_token": refresh_token},
        headers={"Origin": "http://localhost:5173"},
    )

    assert refresh_response.status_code == 401

def test_refresh_without_cookie(client):
    response = client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "http://localhost:5173"},
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Refresh token is missing"

def test_refresh_with_invalid_origin(client):
    response = client.post(
        "/api/v1/auth/refresh",
        headers={"Origin": "https://malicious-example.com"},
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Invalid request origin"
