from flask import Blueprint, request, jsonify
import oracledb
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from db import get_connection

goods_bp = Blueprint("goods", __name__, url_prefix="/goods")



@goods_bp.route("/newid", methods=["GET"])
def get_new_grn_id():
    """Generate the next GRN ID."""
    connection = None
    try:
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute("SELECT NVL(MAX(GRN_ID), 0) + 1 FROM GOODS_RECEIPT")
        row = cursor.fetchone()
        new_id = row[0] if row else 1
        cursor.close()

        return jsonify({"grn_id": int(new_id)})

    except oracledb.Error as e:
        print(f"Error in get_new_grn_id: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@goods_bp.route("/all", methods=["GET"])
def get_all_goods():
    """Get all goods receipt records (summary for dropdown)."""
    connection = None
    try:
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute(
            """SELECT g.GRN_ID, g.SUPPLIER_ID, s.SUPPLIER_NAME
               FROM GOODS_RECEIPT g
               LEFT JOIN SUPPLIER_MASTER s ON g.SUPPLIER_ID = s.SUPPLIER_ID
               ORDER BY g.GRN_ID"""
        )
        rows = cursor.fetchall()
        cursor.close()

        records = [
            {
                "grn_id": row[0],
                "supplier_id": row[1],
                "supplier_name": row[2] if row[2] is not None else ""
            }
            for row in rows
        ]
        return jsonify(records)

    except oracledb.Error as e:
        print(f"Error in get_all_goods: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@goods_bp.route("/<int:grn_id>", methods=["GET"])
def get_goods_by_id(grn_id):
    """Get a single goods receipt record by GRN ID."""
    connection = None
    try:
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute(
            """SELECT GRN_ID, SUPPLIER_ID, ITEM_ID, WAREHOUSE_ID,
                      QUANTITY, UNIT_COST, RECEIPT_DATE
               FROM GOODS_RECEIPT
               WHERE GRN_ID = :1""",
            [grn_id],
        )
        row = cursor.fetchone()
        cursor.close()

        if not row:
            return jsonify({"success": False, "message": "Record not found."}), 404

        record = {
            "grn_id": row[0],
            "supplier_id": row[1],
            "item_id": row[2],
            "warehouse_id": row[3],
            "quantity": float(row[4]) if row[4] is not None else None,
            "unit_cost": float(row[5]) if row[5] is not None else None,
            "receipt_date": row[6].strftime("%Y-%m-%d") if row[6] else None,
        }
        return jsonify(record)

    except oracledb.Error as e:
        print(f"Error in get_goods_by_id: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@goods_bp.route("/", methods=["POST"])
def insert_goods():
    """Insert a new goods receipt record."""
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
            """INSERT INTO GOODS_RECEIPT
               (GRN_ID, SUPPLIER_ID, ITEM_ID, WAREHOUSE_ID,
                QUANTITY, UNIT_COST, RECEIPT_DATE)
               VALUES (:1, :2, :3, :4, :5, :6, TO_DATE(:7, 'YYYY-MM-DD'))""",
            [
                int(data["grn_id"]),
                int(data["supplier_id"]),
                int(data["item_id"]),
                int(data["warehouse_id"]),
                float(data["quantity"]),
                float(data["unit_cost"]),
                data["receipt_date"],
            ],
        )
        connection.commit()
        cursor.close()

        return jsonify({"success": True, "message": "Goods receipt added successfully."})

    except oracledb.Error as e:
        print(f"Error in insert_goods: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@goods_bp.route("/<int:grn_id>", methods=["PUT"])
def update_goods(grn_id):
    """Update an existing goods receipt record."""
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
            """UPDATE GOODS_RECEIPT
               SET SUPPLIER_ID   = :1,
                   ITEM_ID       = :2,
                   WAREHOUSE_ID  = :3,
                   QUANTITY      = :4,
                   UNIT_COST     = :5,
                   RECEIPT_DATE  = TO_DATE(:6, 'YYYY-MM-DD')
               WHERE GRN_ID = :7""",
            [
                int(data["supplier_id"]),
                int(data["item_id"]),
                int(data["warehouse_id"]),
                float(data["quantity"]),
                float(data["unit_cost"]),
                data["receipt_date"],
                grn_id,
            ],
        )
        connection.commit()
        cursor.close()

        return jsonify({"success": True, "message": "Goods receipt updated successfully."})

    except oracledb.Error as e:
        print(f"Error in update_goods: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@goods_bp.route("/suppliers", methods=["GET"])
def get_suppliers():
    """Get all suppliers from SUPPLIER_MASTER."""
    connection = None
    try:
        connection = get_connection()
        if not connection:
            return jsonify({"success": False, "message": "Database connection failed."}), 500

        cursor = connection.cursor()
        cursor.execute("SELECT SUPPLIER_ID, SUPPLIER_NAME FROM SUPPLIER_MASTER ORDER BY SUPPLIER_ID")
        rows = cursor.fetchall()
        cursor.close()

        records = [{"id": row[0], "name": row[1]} for row in rows]
        return jsonify(records)
    except oracledb.Error as e:
        print(f"Error in get_suppliers: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if connection:
            connection.close()


@goods_bp.route("/items", methods=["GET"])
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


@goods_bp.route("/warehouses", methods=["GET"])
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

