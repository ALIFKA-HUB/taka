.PHONY: fmt check test build dev-backend dev-frontend

fmt:
	cd backend && gofmt -w .
	cd frontend && npm run format

check:
	cd backend && go vet ./...
	cd frontend && npm run format:check && npm run lint && npm run typecheck

test:
	cd backend && go test -v ./...

build:
	cd backend && go build ./...
	cd frontend && npm run build

dev-backend:
	cd backend && go run ./cmd/server

dev-frontend:
	cd frontend && npm run dev
