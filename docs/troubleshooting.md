# Troubleshooting

[Back to the README](../README.md) · [Using Job Tracker every day](self-hosting.md)

Problems with the everyday app and how to fix them. Run the commands in the app folder.

When a command shows an error, the window stays open with the message and, when the app does not start, the last lines
of its log. The full log: `docker compose logs app`.

## Docker is not running

On Linux, `start` offers to run `sudo systemctl start docker`. A permission error on the Docker socket means you are not
in the `docker` group yet, or have not logged in again since joining it.

## Port 8081 is in use

Another program runs on it. Job Tracker from another folder does not count: it is the same app, and starting it from
here replaces it. To see which program it is: `sudo ss -ltnp 'sport = :8081'` on Linux,
`Get-Process -Id (Get-NetTCPConnection -LocalPort 8081).OwningProcess` in PowerShell on Windows.

## Password authentication failed for the database

The app keeps restarting with `password authentication failed for user "jobtracker"`: the database was created earlier
with another password. PostgreSQL keeps the password it got on its first start and ignores a later `DB_PASSWORD`. Every
folder shares the same data (the project name `job-tracker-app`), so a trial run from another folder counts too.

Either start over with an empty database, which **deletes everything in it** (`docker compose down -v`), or keep the
data and give the database the password from `.env` (with the default `DB_USER` and `DB_NAME`):

```bash
password=$(sed -n 's/^[[:space:]]*DB_PASSWORD[[:space:]]*=[[:space:]]*//p' .env | head -n 1 | sed 's/[[:space:]]\{1,\}#.*$//')
docker compose exec -T db psql -U jobtracker -d jobtracker -c "ALTER USER jobtracker WITH PASSWORD '$password';"
docker compose restart app
```

```powershell
# Windows (PowerShell)
$password = ((Get-Content .env) -match '^\s*DB_PASSWORD\s*=' | Select-Object -First 1) -replace '^\s*DB_PASSWORD\s*=\s*', '' -replace '\s+#.*$', ''
docker compose exec -T db psql -U jobtracker -d jobtracker -c "ALTER USER jobtracker WITH PASSWORD '$password';"
docker compose restart app
```

## Forgot the password

Set `APP_ADMIN_RESET_PASSWORD=true` and a new `APP_ADMIN_PASSWORD` in `.env`, start the app, sign in, then remove
`APP_ADMIN_RESET_PASSWORD` again. All other sessions are signed out.

## Another device cannot connect

Check that the app runs on the computer and the device is on the same network. Also check `APP_BIND` in `.env`:
`127.0.0.1` keeps the app to the computer, and an address the computer no longer has stops it from starting. On Windows,
check that the Wi-Fi is a private network and that the firewall rule was added in `setup`.

Through a VPN, check that it is connected on both devices; with `APP_BIND=127.0.0.1` the other device needs the VPN's
HTTPS address, at home too.

## A backup fails

With "Could not create the backup folder", the backup folder cannot be written to. On Windows, ransomware protection
(Controlled folder access) blocks Documents and Desktop. Set `BACKUP_DIR` in `.env` to another folder.

## AI provider is unreachable

AI summaries fail with "AI provider is unreachable or timed out", although the provider works elsewhere. On Linux, if
the error comes at once, the app may have no DNS. When Docker starts with the computer before the Wi-Fi connects, the
containers get no working DNS server and stay without one until they are restarted. The rest of the app looks up nothing
on the internet, so it works. To check, look up the provider's host from `AI_BASE_URL`, for example:

```bash
docker compose exec app getent hosts generativelanguage.googleapis.com
```

No output means no DNS: `docker compose restart app` fixes it until the next time. To fix it for good, give Docker DNS
servers that do not depend on the network you are in, in `/etc/docker/daemon.json` (if the file exists, add the setting
to it), for example Quad9 and Cloudflare:

```json
{ "dns": ["9.9.9.9", "1.1.1.1"] }
```

Then run `sudo systemctl restart docker`, which restarts every container on the computer. Some company networks block
outside DNS servers; there, use theirs.
