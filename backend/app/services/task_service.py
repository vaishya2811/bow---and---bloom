
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.task import Task, TaskStatus
from app.models.user import User
from app.schemas.task import TaskCreate, TaskUpdate


def create_task(
    db: Session,
    current_user: User,
    task_data: TaskCreate,
) -> Task:

    task = Task(
        user_id=current_user.id,
        title=task_data.title.strip(),
        description=task_data.description,
        due_date=task_data.due_date,
    )

    db.add(task)
    db.commit()
    db.refresh(task)

    return task


def get_user_tasks(
    db: Session,
    current_user: User,
    status_filter: TaskStatus | None = None,
) -> list[Task]:

    query = select(Task).where(
        Task.user_id == current_user.id
    )

    if status_filter:
        query = query.where(Task.status == status_filter)

    query = query.order_by(Task.created_at.desc())

    return list(db.scalars(query).all())


def update_task(
    db: Session,
    current_user: User,
    task_id: int,
    task_data: TaskUpdate,
) -> Task | None:

    task = db.scalar(
        select(Task).where(
            Task.id == task_id,
            Task.user_id == current_user.id,
        )
    )

    if task is None:
        return None

    updates = task_data.model_dump(exclude_unset=True)

    for field, value in updates.items():
        if isinstance(value, str) and field == "title":
            value = value.strip()

            if not value:
                raise ValueError(
                    "Task title cannot be blank"
                )

        if field == "status":
            previous_status = task.status

            if (
                value == TaskStatus.COMPLETED
                and previous_status != TaskStatus.COMPLETED
            ):
                task.completed_at = datetime.now(timezone.utc)

            elif (
                previous_status == TaskStatus.COMPLETED
                and value != TaskStatus.COMPLETED
            ):
                task.completed_at = None

        setattr(task, field, value)

    db.commit()
    db.refresh(task)

    return task


def delete_task(
    db: Session,
    current_user: User,
    task_id: int,
) -> bool:

    task = db.scalar(
        select(Task).where(
            Task.id == task_id,
            Task.user_id == current_user.id,
        )
    )

    if task is None:
        return False

    db.delete(task)
    db.commit()

    return True
