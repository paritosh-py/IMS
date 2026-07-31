from flask import Flask
from flask_cors import CORS
from api.goods_receipt import goods_bp
from api.stock_issue import stock_bp
from api.stock_adjustment import adjustment_bp

app = Flask(__name__)
CORS(app)

# Register blueprints
app.register_blueprint(goods_bp)
app.register_blueprint(stock_bp)
app.register_blueprint(adjustment_bp)


@app.route("/test", methods=["GET"])
def test_connection():
    """Quick health check endpoint."""
    from db import get_connection

    connection = get_connection()
    if connection:
        connection.close()
        return "Python Backend: Oracle Connected Successfully"
    else:
        return "Python Backend: Connection Failed", 500
                                                       

if __name__ == "__main__":
    print("Python Goods Receipt Backend starting on port 5000...")
    app.run(host="0.0.0.0", port=5000, debug=True)
