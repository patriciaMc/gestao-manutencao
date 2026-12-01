#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Somente o projeto de teste local, sem remoção de volumes.
sudo docker compose -p sgp-teste up -d --build --wait
sudo docker compose -p sgp-teste exec -T -e SCI_SIMULACAO_LOCAL=SIM api node dist/scripts/simular-sci.js --confirmar-dados-ficticios
