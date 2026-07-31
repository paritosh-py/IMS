from flask import Blueprint, request, jsonify
import oracledb
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from db import get_connection

adjustment_bp = Blueprint("adjustment", __name__, url_prefix="/adjustment")


def _get_current_stock(connection, item_id, warehouse_id):
    """Get the latest stock balance for an item in a warehouse."""
    cursor = connection.cursor()
    cursor.execute(
        """SELECT BALANCE_QTY
           FROM STOCK_LEDGER
           WHERE ITEM_ID = :1 AND WAREHOUSE_ID = :2
           ORDER BY LEDGER_ID DESC""",
        [int(item_id), int(warehouse_id)],
    )
    row = cursor.fetchone()
    cursor.close()

    if not row or row[0] is None:
        return 0.0
    return float(row[0])


def _insert_stock_ledger_entry(connection, item_id, warehouse_id, transaction_type, quantity, balance_qty, transaction_date):
    """Insert a stock ledger entry for the adjustment transaction."""
    cursor = connection.cursor()
    cursor.execute(
        "SELECT NVL(MAX(LEDGER_ID), 0) + 1 FROM STOCK_LEDGER"
    )
    row = cursor.fetchone()
    ledger_id = int(row[0]) if row and row[0] is not None else 1

    cursor.execute(
        """INSERT INTO STOCK_LEDGER
           (LEDGER_ID, ITEM_ID, WAREHOUSE_ID, TRANSACTION_TYPE, QUANTITY, BALANCE_QTY, TRANSACTION_DATE)
           VALUES (:1, :2, :3, :4, :5, :6, TO_DATE(:7, 'YYYY-MM-DD'))""",
        [
            ledger_id,
            int(item_id),
            int(warehouse_id),
            transaction_type,
            float(quantity),
            float(balance_qty),
            transaction_date,
        ],
    )
    cursor.close()


@adjustment_bp.route("/lov", methods=["GET"])
def get_adjustment_lov():
    """Get LOV options for Adjustment Type from LOV_MASTER table."""
    connection = None
    try:
        field_name = request.args.get("field", "Adjustment Type")
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute(
            """SELECT OPTION_VALUE
               FROM LOV_MASTER
               WHERE FIELD_NAME = :1 AND STATUS = 'Active'
               ORDER BY ID""",
            [field_name],
        )
        rows = cursor.fetchall()
        cursor.close()

        options = [row[0] for row in rows if row[0]]
        return jsonify(options)
    except oracledb.Error as e:
        print(f"Error in get_adjustment_lov: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()



@adjustment_bp.route("/newid", methods=["GET"])
def get_new_adjustment_id():
    """Generate the next ADJUSTMENT ID."""
    connection = None
    try:
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute("SELECT NVL(MAX(ADJUSTMENT_ID), 0) + 1 FROM STOCK_ADJUSTMENT")
        row = cursor.fetchone()
        new_id = row[0] if row else 1
        cursor.close()

        return jsonify({"adjustment_id": int(new_id)})

    except oracledb.Error as e:
        print(f"Error in get_new_adjustment_id: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@adjustment_bp.route("/all", methods=["GET"])
def get_all_adjustments():
    """Get all stock adjustment records (summary for dropdown)."""
    connection = None
    try:
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute(
            """SELECT a.ADJUSTMENT_ID, a.ITEM_ID, i.ITEM_NAME
               FROM STOCK_ADJUSTMENT a
               LEFT JOIN ITEM_MASTER i ON a.ITEM_ID = i.ITEM_ID
               ORDER BY a.ADJUSTMENT_ID"""
        )
        rows = cursor.fetchall()
        cursor.close()

        records = [
            {
                "adjustment_id": row[0],
                "item_id": row[1],
                "item_name": row[2] if row[2] is not None else ""
            }
            for row in rows
        ]
        return jsonify(records)

    except oracledb.Error as e:
        print(f"Error in get_all_adjustments: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@adjustment_bp.route("/<int:adjustment_id>", methods=["GET"])
def get_adjustment_by_id(adjustment_id):
    """Get a single stock adjustment record by Adjustment ID."""
    connection = None
    try:
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute(
            """SELECT ADJUSTMENT_ID, ITEM_ID, WAREHOUSE_ID, QUANTITY, ADJUSTMENT_TYPE, REASON, ADJUSTMENT_DATE
               FROM STOCK_ADJUSTMENT
               WHERE ADJUSTMENT_ID = :1""",
            [adjustment_id],
        )
        row = cursor.fetchone()
        cursor.close()

        if not row:
            return jsonify({"success": False, "message": "Record not found."}), 404

        record = {
            "adjustment_id": row[0],
            "item_id": row[1],
            "warehouse_id": row[2],
            "quantity": float(row[3]) if row[3] is not None else None,
            "adjustment_type": row[4] if row[4] is not None else "",
            "reason": row[5] if row[5] is not None else "",
            "adjustment_date": row[6].strftime("%Y-%m-%d") if row[6] else None,
        }
        return jsonify(record)

    except oracledb.Error as e:
        print(f"Error in get_adjustment_by_id: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@adjustment_bp.route("/", methods=["POST"])
def insert_adjustment():
    """Insert a new stock adjustment record."""
    connection = None
    try:
        data = request.get_json()
        if not data:
            return jsonify({"success": False, "message": "No data provided."}), 400

        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        item_id = int(data["item_id"])
        warehouse_id = int(data["warehouse_id"])
        quantity = float(data["quantity"])
        adjustment_type = (data.get("adjustment_type") or "").strip()
        adjustment_date = data["adjustment_date"]

        current_stock = _get_current_stock(connection, item_id, warehouse_id)

        if adjustment_type.lower() == "decrease":
            if current_stock < quantity:
                return jsonify({"success": False, "message": "Insufficient stock available for this decrease adjustment."}), 400
            new_balance = current_stock - quantity
            transaction_type = "OUT"
        else:
            new_balance = current_stock + quantity
            transaction_type = "IN"

        cursor = connection.cursor()
        cursor.execute(
            """INSERT INTO STOCK_ADJUSTMENT
               (ADJUSTMENT_ID, ITEM_ID, WAREHOUSE_ID, QUANTITY, ADJUSTMENT_TYPE, REASON, ADJUSTMENT_DATE)
               VALUES (:1, :2, :3, :4, :5, :6, TO_DATE(:7, 'YYYY-MM-DD'))""",
            [
                int(data["adjustment_id"]),
                item_id,
                warehouse_id,
                quantity,
                adjustment_type,
                data.get("reason", ""),
                adjustment_date,
            ],
        )
        _insert_stock_ledger_entry(
            connection,
            item_id,
            warehouse_id,
            transaction_type,
            quantity,
            new_balance,
            adjustment_date,
        )
        connection.commit()
        cursor.close()

        return jsonify({"success": True, "message": "Stock adjustment created successfully."})

    except oracledb.Error as e:
        print(f"Error in insert_adjustment: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@adjustment_bp.route("/<int:adjustment_id>", methods=["PUT"])
def update_adjustment(adjustment_id):
    """Update an existing stock adjustment record."""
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
            """UPDATE STOCK_ADJUSTMENT
               SET ITEM_ID         = :1,
                   WAREHOUSE_ID    = :2,
                   QUANTITY        = :3,
                   ADJUSTMENT_TYPE = :4,
                   REASON          = :5,
                   ADJUSTMENT_DATE = TO_DATE(:6, 'YYYY-MM-DD')
               WHERE ADJUSTMENT_ID = :7""",
            [
                int(data["item_id"]),
                int(data["warehouse_id"]),
                float(data["quantity"]),
                data["adjustment_type"],
                data.get("reason", ""),
                data["adjustment_date"],
                adjustment_id
            ],
        )
        connection.commit()
        cursor.close()

        return jsonify({"success": True, "message": "Stock adjustment updated successfully."})

    except oracledb.Error as e:
        print(f"Error in update_adjustment: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@adjustment_bp.route("/items", methods=["GET"])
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


@adjustment_bp.route("/warehouses", methods=["GET"])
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
