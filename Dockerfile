FROM node:22-bookworm-slim AS node
FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8084
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/LICENSE /usr/local/share/doc/node/LICENSE
WORKDIR /app
COPY requirements.txt ./
RUN node --version && python -m pip install --disable-pip-version-check --no-cache-dir -r requirements.txt

# Only the files read by the application and its five Node workers.
COPY --chown=10001:10001 server.py ./
COPY --chown=10001:10001 core/ ./core/
COPY --chown=10001:10001 games/ ./games/
COPY --chown=10001:10001 static/ ./static/
COPY --chown=10001:10001 vendors/pool.cjs vendors/drones.cjs ./vendors/
COPY --chown=10001:10001 vendors/desk/engine.cjs ./vendors/desk/
COPY --chown=10001:10001 vendors/partyplus/race.cjs ./vendors/partyplus/
COPY --chown=10001:10001 vendors/sports/referee.mjs ./vendors/sports/
COPY --chown=10001:10001 qa/public.py ./qa/
ENV HOME=/tmp
USER 10001:10001
EXPOSE 8084
HEALTHCHECK --interval=20s --start-period=10s --timeout=5s --retries=3 \
  CMD ["python", "-c", "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.environ['PORT'] + '/health', timeout=3).close()"]
CMD ["python", "server.py"]
