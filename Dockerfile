# Use a more recent, secure version of Node.js
FROM node:18-alpine

# Install necessary system dependencies
RUN apk add --no-cache bash git ffmpeg imagemagick

# Set the working directory
WORKDIR /usr/src/app

# Copy package.json and package-lock.json first to leverage Docker cache
COPY package*.json ./

# Install production dependencies
RUN npm install --production

# Copy the rest of the application source code
COPY . .

# Make the startup script executable
RUN chmod +x ./wait-for-it.sh

# Set the command to run on container start
CMD [ "./wait-for-it.sh", "mongo:27017", "--", "node", "server.js" ]
