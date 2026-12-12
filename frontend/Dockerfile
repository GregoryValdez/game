# ============================================
# STAGE 1: Build the React app
# ============================================
# Start with a Node.js image that includes npm and build tools
FROM node:22-alpine AS build

# Set working directory inside the container
WORKDIR /app

# Copy package files first (for Docker layer caching)
# This means if package.json doesn't change, Docker reuses this layer
COPY package*.json ./

# Install dependencies
# Using 'npm install' instead of 'npm ci' for create-react-app compatibility
RUN npm ci

# Copy the rest of the application code
COPY . .

# The API address gets baked into the JavaScript at build time.
# Override it with: docker build --build-arg VITE_API_BASE_URL=http://<host>:8000 .
ARG VITE_API_BASE_URL=http://localhost:8000
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

# Build the React app for production
# This creates optimized static files in the 'dist' folder
RUN npm run build

# ============================================
# STAGE 2: Serve the built app with nginx
# ============================================
# Start fresh with a lightweight nginx image
# We don't need Node.js anymore - just a web server
FROM nginx:alpine

# Copy ONLY the built files from stage 1 to nginx's web root
# This means our final image doesn't include source code, node_modules, or build tools
COPY --from=build /app/dist /usr/share/nginx/html

# Serve the app and proxy /api/ to the backend container (see nginx.conf)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Expose port 80 for HTTP traffic
EXPOSE 80

# Start nginx (stays running in foreground)
CMD ["nginx", "-g", "daemon off;"]

