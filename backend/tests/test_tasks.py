
def register_and_login(client, email):
    """Register a test user and return their authentication headers."""

    register_response = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "TaskPassword@123",
            "display_name": "Task User"
        }
    )

    assert register_response.status_code == 201

    login_response = client.post(
        "/api/v1/auth/login",
        json={
            "email": email,
            "password": "TaskPassword@123"
        }
    )

    assert login_response.status_code == 200

    token = login_response.json()["access_token"]

    return {"Authorization": f"Bearer {token}"}


def test_create_task(client):
    headers = register_and_login(client, "create@example.com")

    response = client.post(
        "/api/v1/tasks/",
        headers=headers,
        json={
            "title": "Complete backend testing",
            "description": "Write automated API tests"
        }
    )

    assert response.status_code == 201

    data = response.json()

    assert data["title"] == "Complete backend testing"
    assert data["description"] == "Write automated API tests"
    assert data["status"] == "PENDING"
    assert "id" in data


def test_list_tasks(client):
    headers = register_and_login(client, "list@example.com")

    client.post(
        "/api/v1/tasks/",
        headers=headers,
        json={"title": "Task one"}
    )

    response = client.get(
        "/api/v1/tasks/",
        headers=headers
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["title"] == "Task one"


def test_filter_tasks_by_status(client):
    headers = register_and_login(client, "filter@example.com")

    task_response = client.post(
        "/api/v1/tasks/",
        headers=headers,
        json={"title": "Pending task"}
    )

    task_id = task_response.json()["id"]

    client.post(
        "/api/v1/tasks/",
        headers=headers,
        json={"title": "Another pending task"}
    )

    client.patch(
        f"/api/v1/tasks/{task_id}",
        headers=headers,
        json={"status": "IN_PROGRESS"}
    )

    response = client.get(
        "/api/v1/tasks/?status_filter=IN_PROGRESS",
        headers=headers
    )

    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["status"] == "IN_PROGRESS"


def test_update_task(client):
    headers = register_and_login(client, "update@example.com")

    create_response = client.post(
        "/api/v1/tasks/",
        headers=headers,
        json={"title": "Original task"}
    )

    task_id = create_response.json()["id"]

    response = client.patch(
        f"/api/v1/tasks/{task_id}",
        headers=headers,
        json={
            "title": "Updated task",
            "description": "Updated description",
            "status": "IN_PROGRESS"
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert data["title"] == "Updated task"
    assert data["description"] == "Updated description"
    assert data["status"] == "IN_PROGRESS"


def test_delete_task(client):
    headers = register_and_login(client, "delete@example.com")

    create_response = client.post(
        "/api/v1/tasks/",
        headers=headers,
        json={"title": "Task to delete"}
    )

    task_id = create_response.json()["id"]

    delete_response = client.delete(
        f"/api/v1/tasks/{task_id}",
        headers=headers
    )

    assert delete_response.status_code == 204

    list_response = client.get(
        "/api/v1/tasks/",
        headers=headers
    )

    assert list_response.status_code == 200
    assert len(list_response.json()) == 0


def test_user_cannot_access_another_users_task(client):
    # User A creates a task.
    user_a_headers = register_and_login(
        client, "usera@example.com"
    )

    create_response = client.post(
        "/api/v1/tasks/",
        headers=user_a_headers,
        json={"title": "User A private task"}
    )

    task_id = create_response.json()["id"]

    # User B logs in.
    user_b_headers = register_and_login(
        client, "userb@example.com"
    )

    # User B must not see User A's task.
    list_response = client.get(
        "/api/v1/tasks/",
        headers=user_b_headers
    )

    assert list_response.status_code == 200
    assert len(list_response.json()) == 0

    # User B must not update User A's task.
    update_response = client.patch(
        f"/api/v1/tasks/{task_id}",
        headers=user_b_headers,
        json={"title": "Unauthorized update"}
    )

    assert update_response.status_code == 404

    # User B must not delete User A's task.
    delete_response = client.delete(
        f"/api/v1/tasks/{task_id}",
        headers=user_b_headers
    )

    assert delete_response.status_code == 404


def test_task_endpoints_require_authentication(client):
    create_response = client.post(
        "/api/v1/tasks/",
        json={"title": "Unauthenticated task"}
    )

    list_response = client.get("/api/v1/tasks/")

    update_response = client.patch(
        "/api/v1/tasks/1",
        json={"title": "Unauthorized update"}
    )

    delete_response = client.delete("/api/v1/tasks/1")

    assert create_response.status_code == 401
    assert list_response.status_code == 401
    assert update_response.status_code == 401
    assert delete_response.status_code == 401


def test_task_rejects_blank_title(client):
    headers = register_and_login(
        client, "blanktitle@example.com"
    )

    response = client.post(
        "/api/v1/tasks/",
        headers=headers,
        json={"title": "   "}
    )

    assert response.status_code == 422
