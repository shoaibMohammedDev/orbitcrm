# Docker assets

The Compose definition deliberately lives at the repository root as `docker-compose.yml` so
`docker compose` works from the project root. See [`../README.md`](../README.md) for service
details and verification commands.

This directory is reserved for additional Docker assets (Dockerfiles, override files,
healthcheck scripts) as they are introduced. Do not duplicate the root Compose file here.
