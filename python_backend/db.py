import oracledb


DB_CONFIG = {
    "user": "PRAVINPAWARGROUP_SCHEMA_GYF97",
    "password": "E0WF37I10VC2Y6PG45yZDSQ6N$N6U7",
    "dsn": "tcps://db.freesql.com:2484/23ai_34ui2",
}


def get_connection():
    """Create and return an Oracle database connection (thin mode)."""
    try:
        connection = oracledb.connect(
            user=DB_CONFIG["user"],
            password=DB_CONFIG["password"],
            dsn=DB_CONFIG["dsn"],
        )
        print("Oracle Connected (Python)")
        return connection
    except oracledb.Error as e:
        print(f"Oracle connection error: {e}")
        return None
