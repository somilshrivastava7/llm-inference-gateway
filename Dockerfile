
# Use Node.js as the base image
FROM node:22-alpine

# Set working directory inside the container
WORKDIR /app

# Copy package files first
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy the remaining project files
COPY . .

# Expose Express port
EXPOSE 3000

# Start the application
CMD ["npm", "start"]



# Instruction	Purpose
# FROM	Selects the base image
# WORKDIR	Sets the working directory
# COPY	Copies files into the image
# RUN	Executes commands while building
# EXPOSE	Documents the application port
# CMD	Defines the startup command