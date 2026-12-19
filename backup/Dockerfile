FROM postgres:16-alpine
# Installed when the image is built, so backups need no internet.
RUN apk add --no-cache openssl
COPY backup.sh anonymise.sql restore.sh /scripts/
ENTRYPOINT ["sh", "/scripts/backup.sh"]
