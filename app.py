from flask import Flask
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

app = Flask(__name__)

# Configure rate limiter here
limiter = Limiter(
    get_remote_address,
    app=app,
    storage_uri="redis://localhost:6379"
)

@app.route("/")
@limiter.limit("5 per minute")
def home():
    return "Hello! You can only visit this page 5 times per minute."

if __name__ == "__main__":
    app.run(debug=True)
