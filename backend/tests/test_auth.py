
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
