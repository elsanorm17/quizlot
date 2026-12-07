import os
from contextlib import contextmanager

import mysql.connector
from dotenv import load_dotenv

load_dotenv()


def database_configured() -> bool:
    has_location = os.getenv("DB_SOCKET") or os.getenv("DB_HOST")
    return bool(has_location) and all(os.getenv(key) for key in ("DB_NAME", "DB_USER", "DB_PASSWORD"))


@contextmanager
def get_connection(user_id: int | None = None):
    """Open a short-lived MySQL connection. Configure DB_* variables first."""
    if not database_configured():
        raise RuntimeError("Database is not configured; set DB_* environment variables.")
    connection_options = {
        "database": os.environ["DB_NAME"],
        "user": os.environ["DB_USER"],
        "password": os.environ["DB_PASSWORD"],
        "connection_timeout": 5,
    }
    if os.getenv("DB_SOCKET"):
        connection_options["unix_socket"] = os.environ["DB_SOCKET"]
    else:
        connection_options["host"] = os.environ["DB_HOST"]
        connection_options["port"] = int(os.getenv("DB_PORT", "3306"))
    connection = mysql.connector.connect(**connection_options)
    try:
        cursor = connection.cursor()
        cursor.execute("SET @current_user_id = %s", (user_id,))
        cursor.close()
        yield connection
    finally:
        connection.close()
