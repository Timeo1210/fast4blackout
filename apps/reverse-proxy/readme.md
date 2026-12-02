File located in /usr/local/var/reverse-proxy

Configuration lives in `.env` (see `.env.example`). Certificates (`*.pem`) are not committed:
generate them with `mkcert <SERVER_NAME>`.

Build the config:

```sh
set -a; . ./.env; set +a
envsubst '${SERVER_NAME} ${SSL_CERT} ${SSL_CERT_KEY}' < nginx.conf.template > nginx.conf
```
