# Flask API image.
# Build from the project_app folder (requirements.txt lives there):
#   docker build -f backend/Dockerfile -t week3-backend .
FROM python:3.12-slim

# Don't write .pyc files, and print logs straight away instead of buffering
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install dependencies first so this layer is cached until requirements change
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ .

# Run as a regular user instead of root
RUN useradd --create-home app
USER app

EXPOSE 8000

# Create the tables (safe to repeat; existing tables are left alone),
# then serve the app with gunicorn, a production web server.
CMD ["sh", "-c", "flask --app app init-db && exec gunicorn --bind 0.0.0.0:8000 --workers 2 app:app"]
