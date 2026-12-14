# Use official Python runtime as a parent image
FROM python:3.11-slim

# Set the working directory inside the container
WORKDIR /app

# Copy the current directory contents into the container's /app 
COPY . /app

# Install the Python dependencies from the requirements.txt file
RUN pip install --no-cache-dir -r requirements.txt

# Expose port 5000, allowing access to the Flask app from inside the container
EXPOSE 5000

# Run the Flask app when the container starts
CMD ["python", "app.py"]