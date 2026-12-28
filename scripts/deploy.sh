#!/bin/bash
# Lo ejecuta GitHub Actions en el VPS, con el commit ya descargado (.github/workflows/ci.yml).
# Uso: scripts/deploy.sh <imagen> <commit> <usuario de GitHub>   (token de GHCR por la entrada estándar)

set -Eeuo pipefail
cd "$(dirname "$0")/.."

IMAGE="$1" SHA="$2" GH_USER="$3"
PROJECT="$(docker compose config | sed -n 's/^name: //p')"

echo "### Descargando las imágenes de $SHA ..."
# Credenciales en una carpeta temporal, para no dejar el token en el servidor
AUTH="$(mktemp -d)"
trap 'rm -rf "$AUTH"' EXIT
docker --config "$AUTH" login ghcr.io -u "$GH_USER" --password-stdin
for service in app migrate; do
  docker --config "$AUTH" pull -q "$IMAGE-$service:$SHA"
done

echo "### Respaldando la base ..."
bash ./backup.sh

# Desde aquí Docker Compose usa las imágenes nuevas: son los nombres que él mismo daría al compilar
for service in app migrate; do
  docker tag "$IMAGE-$service:$SHA" "$PROJECT-$service:latest"
  docker rmi "$IMAGE-$service:$SHA" > /dev/null
done

echo "### Aplicando las migraciones ..."
# Antes de tocar la app: si fallan, sigue funcionando la versión anterior
docker compose up -d --no-build --wait postgres
docker compose run --rm -T migrate

echo "### Arrancando la app ..."
docker compose up -d --no-build --no-deps app nginx
# Nginx guarda la IP del contenedor anterior y la configuración con la que arrancó
docker compose restart nginx

docker image prune -f > /dev/null
echo "### Listo"
