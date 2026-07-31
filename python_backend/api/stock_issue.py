from flask import Blueprint, request, jsonify
import oracledb
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from db import get_connection
    
stock_bp = Blueprint("stock", __name__, url_prefix="/stock")


@stock_bp.route("/newid", methods=["GET"])
def get_new_issue_id():
    """Generate the next ISSUE ID."""
    connection = None
    try:
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute("SELECT NVL(MAX(ISSUE_ID), 0) + 1 FROM STOCK_ISSUE")
        row = cursor.fetchone()
        new_id = row[0] if row else 1
        cursor.close()

        return jsonify({"issue_id": int(new_id)})

    except oracledb.Error as e:
        print(f"Error in get_new_issue_id: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@stock_bp.route("/all", methods=["GET"])
def get_all_stock():
    """Get all stock issue records (summary for dropdown)."""
    connection = None
    try:
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute(
            """SELECT s.ISSUE_ID, s.ITEM_ID, i.ITEM_NAME
               FROM STOCK_ISSUE s
               LEFT JOIN ITEM_MASTER i ON s.ITEM_ID = i.ITEM_ID
               ORDER BY s.ISSUE_ID"""
        )
        rows = cursor.fetchall()
        cursor.close()

        records = [
            {
                "issue_id": row[0],
                "item_id": row[1],
                "item_name": row[2] if row[2] is not None else ""
            }
            for row in rows
        ]
        return jsonify(records)

    except oracledb.Error as e:
        print(f"Error in get_all_stock: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@stock_bp.route("/<int:issue_id>", methods=["GET"])
def get_stock_by_id(issue_id):
    """Get a single stock issue record by Issue ID."""
    connection = None
    try:
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute(
            """SELECT ISSUE_ID, ITEM_ID, WAREHOUSE_ID, QUANTITY, ISSUE_DATE, ISSUE_REASON
               FROM STOCK_ISSUE
               WHERE ISSUE_ID = :1""",
            [issue_id],
        )
        row = cursor.fetchone()
        cursor.close()

        if not row:
            return jsonify({"success": False, "message": "Record not found."}), 404

        record = {
            "issue_id": row[0],
            "item_id": row[1],
            "warehouse_id": row[2],
            "quantity": float(row[3]) if row[3] is not None else None,
            "issue_date": row[4].strftime("%Y-%m-%d") if row[4] else None,
            "issue_reason": row[5] if row[5] is not None else "",
        }
        return jsonify(record)

    except oracledb.Error as e:
        print(f"Error in get_stock_by_id: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@stock_bp.route("/", methods=["POST"])
def insert_stock():
    """Insert a new stock issue record."""
    connection = None
    try:
        data = request.get_json()
        if not data:
            return jsonify({"success": False, "message": "No data provided."}), 400

        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute(
            """INSERT INTO STOCK_ISSUE
               (ISSUE_ID, ITEM_ID, WAREHOUSE_ID, QUANTITY, ISSUE_DATE, ISSUE_REASON)
               VALUES (:1, :2, :3, :4, TO_DATE(:5, 'YYYY-MM-DD'), :6)""",
            [
                int(data["issue_id"]),
                int(data["item_id"]),
                int(data["warehouse_id"]),
                float(data["quantity"]),
                data["issue_date"],
                data.get("issue_reason", "")
            ],
        )
        connection.commit()
        cursor.close()

        return jsonify({"success": True, "message": "Stock issue added successfully."})

    except oracledb.Error as e:
        print(f"Error in insert_stock: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@stock_bp.route("/<int:issue_id>", methods=["PUT"])
def update_stock(issue_id):
    """Update an existing stock issue record."""
    connection = None
    try:
        data = request.get_json()
        if not data:
            return jsonify({"success": False, "message": "No data provided."}), 400

        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute(
            """UPDATE STOCK_ISSUE
               SET ITEM_ID       = :1,
                   WAREHOUSE_ID  = :2,
                   QUANTITY      = :3,
                   ISSUE_DATE    = TO_DATE(:4, 'YYYY-MM-DD'),
                   ISSUE_REASON  = :5
               WHERE ISSUE_ID = :6""",
            [
                int(data["item_id"]),
                int(data["warehouse_id"]),
                float(data["quantity"]),
                data["issue_date"],
                data.get("issue_reason", ""),
                issue_id
            ],
        )
        connection.commit()
        cursor.close()

        return jsonify({"success": True, "message": "Stock issue updated successfully."})

    except oracledb.Error as e:
        print(f"Error in update_stock: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@stock_bp.route("/items", methods=["GET"])
def get_items():
    """Get all items from ITEM_MASTER."""
    connection = None
    try:
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute("SELECT ITEM_ID, ITEM_NAME FROM ITEM_MASTER ORDER BY ITEM_ID")
        rows = cursor.fetchall()
        cursor.close()

        records = [{"id": row[0], "name": row[1]} for row in rows]
        return jsonify(records)
    except oracledb.Error as e:
        print(f"Error in get_items: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@stock_bp.route("/warehouses", methods=["GET"])
def get_warehouses():
    """Get all warehouses from WAREHOUSE_MASTER."""
    connection = None
    try:
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute("SELECT WAREHOUSE_ID, WAREHOUSE_NAME FROM WAREHOUSE_MASTER ORDER BY WAREHOUSE_ID")
        rows = cursor.fetchall()
        cursor.close()

        records = [{"id": row[0], "name": row[1]} for row in rows]
        return jsonify(records)
    except oracledb.Error as e:
        print(f"Error in get_warehouses: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()
