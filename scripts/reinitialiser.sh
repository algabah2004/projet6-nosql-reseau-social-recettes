#!/usr/bin/env bash
# Recrée la base de zéro puis rejoue tous les scripts dans l'ordre.
# Usage : ./reinitialiser.sh [URI]   (par défaut mongodb://localhost:27017)
set -e
URI="${1:-mongodb://localhost:27017}"
cd "$(dirname "$0")"
for f in 01_creation_collections_validation.js 02_index.js 03_jeu_de_donnees.js 04_requetes_demo.js \
         05_tests_validation.js; do
  [ -f "$f" ] || continue
  echo; echo "################ $f"
  mongosh --quiet "$URI" "$f"
done
