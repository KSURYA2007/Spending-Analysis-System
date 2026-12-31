# SpendWise Docker setup

This Compose setup uses one multi-stage Dockerfile to build separate images
for the Node.js API and static frontend. Supabase Auth and PostgreSQL remain
hosted services; no database credentials or Supabase keys are copied into
either image.

## Prerequisites

- Docker Desktop with the Docker Engine running
- A configured `feature/backend/.env` file containing `DATABASE_URL`,
  `SUPABASE_URL`, and `SUPABASE_ANON_KEY`
- The Supabase schema installed by running
  `feature/database/02_create_tables.sql` followed by
  `feature/database/05_indexes.sql`

Keep the real credentials in `feature/backend/.env`. Do not put them in
`.env.example`, Dockerfiles, or source control. The backend image build excludes
`.env` files; Compose supplies the ignored `.env` to the container at runtime.

## Build and start

From this directory (`feature/docker`), run:

```powershell
docker compose up --build -d
docker compose ps
```

Open the frontend at <http://localhost:8080>. The API is published on port
3000, which matches the frontend's local API URL:

```powershell
Invoke-RestMethod http://127.0.0.1:3000/api/health
```

The backend container listens on `0.0.0.0` so Docker can publish its port.
If another local backend already uses port 3000, stop it before starting
Compose.

## Useful commands

```powershell
docker compose logs -f backend
docker compose logs -f frontend
docker compose down
```

To publish both images to Docker Hub, sign in with Docker's CLI, then run:

```powershell
docker login
docker compose build
docker compose push
```

The images use `${DOCKERHUB_USERNAME:-suryakanagaraj}/spending-analysis:backend`
and `${DOCKERHUB_USERNAME:-suryakanagaraj}/spending-analysis:latest`. Set the
`DOCKERHUB_USERNAME` environment variable locally if your Docker Hub username
is different. Never add registry credentials to this project or share them in
chat.

`docker compose down` stops and removes the containers but leaves the built
images available locally.

## GitHub Actions publishing

The repository workflow publishes images on every push to `main`. Configure
these GitHub repository secrets first:

- `DOCKERHUB_USERNAME`
- `DOCKERHUB_TOKEN` (a Docker Hub access token)

The workflow publishes the frontend as
`<DOCKERHUB_USERNAME>/spending-analysis:latest` and the API as
`<DOCKERHUB_USERNAME>/spending-analysis:backend`. It builds each image with
its service-specific context, matching the Compose configuration, and does
not deploy to a production server. The Dockerfile-specific
`Dockerfile.dockerignore` excludes environment files from both build contexts.
