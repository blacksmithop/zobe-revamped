.PHONY: format run stop build clean logs help

# Default target
help:
	@echo "Available commands:"
	@echo "  format  - Format Python code using black"
	@echo "  run     - Run the docker compose services"
	@echo "  stop    - Stop the docker compose services"
	@echo "  build   - Build the docker images"
	@echo "  clean   - Clean up containers and images"
	@echo "  logs    - Show logs from all services"

# Format Python code using black
format:
	@echo "Formatting Python code with black..."
	@docker run --rm -v $(PWD)/api:/code pyfound/black:latest black --line-length 88 /code
	@echo "Python code formatted successfully!"

# Run docker compose
run:
	@echo "Starting chat application..."
	@docker-compose up -d
	@echo "Application started! Frontend: http://localhost:3000, API: http://localhost:8000"

# Stop docker compose
stop:
	@echo "Stopping chat application..."
	@docker-compose down
	@echo "Application stopped!"

# Build docker images
build:
	@echo "Building docker images..."
	@docker-compose build
	@echo "Images built successfully!"

# Clean up containers and images
clean:
	@echo "Cleaning up containers and images..."
	@docker-compose down -v --rmi all
	@docker system prune -f
	@echo "Cleanup completed!"

# Show logs
logs:
	@docker-compose logs -f

# Development mode (with file watching)
dev:
	@echo "Starting in development mode..."
	@docker-compose -f docker-compose.yml -f docker-compose.dev.yml up
