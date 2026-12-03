# TOIR scales reader: reads the scale PCs' Access databases (read-only share mounts) with mdbtools and pushes them to the backend.
FROM python:3.12-slim
RUN apt-get update -qq \
    && apt-get install -y -qq --no-install-recommends mdbtools \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --create-home scales \
    && mkdir /state && chown scales /state
COPY reader.py /app/reader.py
USER scales
ENTRYPOINT ["python3", "-u", "/app/reader.py"]
