#!/bin/sh
# Migrazioni all'avvio, poi gunicorn (pattern finance-tracker/film-randomized).
set -e

python manage.py migrate --noinput

exec gunicorn config.wsgi -b 0.0.0.0:8000 --workers 2 --timeout 60
