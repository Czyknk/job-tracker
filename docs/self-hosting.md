# Using Job Tracker every day

[Back to the README](../README.md)

This sets Job Tracker up as an app on your own computer, Linux or Windows. You start it from a shortcut, and it opens in
the browser. Other devices on the same network, such as a phone, a tablet or another computer, can use it too, and your
data is backed up every day. Everything runs in Docker on your computer; nothing goes to the internet.

The app you use and the code you develop live in **two folders**. The everyday folder only follows releases (versions
such as `v0.2.0`) and is updated with one command; you never edit it. That keeps unfinished changes and test data away
from your real data.

## What you need

- **Linux:** Git, and Docker with its Compose plugin (and Buildx, used only when the app is built from source): follow
  [Install Docker Engine](https://docs.docker.com/engine/install/) for your distribution, or install them from its own
  packages. Then:

  ```bash
  sudo systemctl enable --now docker      # start Docker now and with the system
  sudo usermod -aG docker $USER           # use Docker without sudo; log out and in again afterwards
  ```

- **Windows 10 or 11:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) (set it to start with Windows
  in its settings) and [Git](https://git-scm.com/download/win).

- About 2 GB of free disk space for the app, plus room for your documents and backups.

## Install

1. **Get the app** into a folder of its own, for example `~/apps/job-tracker` (on
   Windows `C:\Apps\JobTracker`):

   ```bash
   git clone https://github.com/Czyknk/job-tracker.git ~/apps/job-tracker
   cd ~/apps/job-tracker
   ```

2. **Create your settings.** Copy `.env.example` to `.env` (`cp .env.example .env`; on Windows `Copy-Item`) and open it
   in a text editor. Set at least these:

   | Setting | What to put |
   | --- | --- |
   | `JWT_SECRET` | a long random value |
   | `APP_ADMIN_EMAIL`, `APP_ADMIN_PASSWORD` | the account you sign in with (the password needs at least 12 characters) |
   | `DB_PASSWORD`, `S3_SECRET_KEY` | long random values. Set them now: the database and the storage keep the first ones they get |
   | `BACKUP_DIR` | optional: where backups go, for example a cloud-synced folder (default: `Job Tracker backups` in Documents) |
   | `AI_BASE_URL`, `AI_MODEL`, `AI_API_KEY` | optional: an AI provider, hosted or on your computer, for the offer summaries (see [AI summaries](configuration.md#ai-summaries)) |

   To make a long random value:

   ```bash
   openssl rand -base64 32
   ```

   ```powershell
   # Windows (PowerShell)
   $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
   ```

   Avoid `$` in the values (a password from a password manager may have one). Docker Compose reads `$NAME` in `.env`
   as a variable and puts an empty text in its place, with a warning `The "NAME" variable is not set`. The values made
   above never contain `$`. If a value already in use has one, delete just `$NAME` from it: that removes the warning
   and leaves the value the app gets unchanged. Escaping it (`$$`) or quoting it would change the value, which the
   database and the storage do not accept once set.

3. **Set it up once:** `./job-tracker setup` (on Windows `.\job-tracker setup` in PowerShell). It does the following:

   | | Linux | Windows |
   | --- | --- | --- |
   | Shortcuts | **Job Tracker** in the app menu; right-click it for Manage, Stop, Back up now and Update | **Job Tracker** on the desktop and in the Start menu; **Job Tracker - manage** (the menu of commands) in the Start menu |
   | Daily backup at 20:00 | a systemd user timer | Task Scheduler |
   | Access from other devices | nothing to add; see [On other devices](#on-other-devices-same-network) | asks whether to add a firewall rule for home (private) networks |

   First, it moves the folder to the newest release, so the app is downloaded rather than built. A backup missed while
   the computer was off runs the next time it is on. Running setup again is safe.

4. **Start it** with the **Job Tracker** shortcut. The first start downloads the app, which takes a minute or two;
   later starts take seconds. The browser opens http://localhost:8081: sign in with the account from `.env`.

## Commands

Everything goes through one command in the app folder: `./job-tracker` (on Windows `.\job-tracker` in PowerShell).
Without a command, it shows a menu of these:

| Command | What it does |
| --- | --- |
| `start` | starts Docker if needed, then the app, opens it in the browser and shows the address for other devices |
| `stop` | stops the app; the data is kept |
| `backup` | backs up the data now |
| `update` | backs up, then updates to the newest release (see [Updates](#updates)) |
| `restore [folder]` | restores a backup: the newest one, or the folder you give (see [Backups](#backups)) |
| `rollback` | undoes the last update: the previous version and its data |
| `setup` | the one-time setup above |

Once Docker starts with the system, the app starts with it too, until you stop it with `stop`. Settings in the app shows
which version is running (the release, such as `v0.2.0`, or the commit when it was built from source).

## On other devices (same network)

1. **Let other devices in**, once:
   - **Linux:** nothing to do. Docker opens the port itself, past firewalls such as ufw or firewalld. That also means
     any network you join can reach the app (a café, a hotel). To choose who can, set `APP_BIND` in `.env` and start
     the app again:
     - `APP_BIND=127.0.0.1`: this computer only, no other device (except over HTTPS through a VPN, see
       [Away from home](#away-from-home-optional));
     - `APP_BIND=<the computer's address on your Wi-Fi>`, for example `192.168.1.19`: that network only. Reserve
       the address in the router (see below), or the app stops answering when it changes.
   - **Windows:** answer yes when `setup` asks. It needs administrator rights and opens port 8081 on private (home)
     networks only. `APP_BIND` works as on Linux; with `APP_BIND=127.0.0.1`, `setup` does not offer the rule. Your home Wi-Fi must be a **private network**: Settings > Network & internet > Wi-Fi > your network > Network profile type: Private. If Windows asked whether Docker Desktop may use the network, and you allowed public networks, the app is reachable on them too: change it in Windows Security > Firewall > Allow an app.

2. **Open the app on the other device** at the address `start` shows, for example `http://192.168.1.19:8081`. The
   computer has to be on and the app running.

3. **On a phone or tablet, add it to the home screen**: in Chrome, open the menu > Add to home screen (on an iPhone, in
   Safari: Share > Add to Home Screen). You stay signed in for 30 days (`SESSION_TTL` in `.env`).

The browser marks the address as "Not secure" because it is plain HTTP. Within your home Wi-Fi, with your own devices,
that is acceptable.

The router may give the computer a different address after a while. To keep it, reserve the address for the computer in
the router's settings (often called "DHCP reservation" or "static lease").

## Away from home (optional)

A VPN that joins your own devices into one private network lets them reach the app from anywhere, with nothing
opened to the internet. Any such VPN works, for example [NetBird](https://netbird.io) or
[Tailscale](https://tailscale.com). Install it on the computer and the other devices, sign them all into the same
network, and let it start with the computer (on Linux usually `sudo systemctl enable` and the name of its service), or
the other devices lose the app after a restart. Then choose one of two ways:

- **HTTP at the computer's VPN address**, for example `http://100.64.0.7:8081`. The VPN encrypts the connection, so the
  browser's "Not secure" means less here than it says. Leave `APP_BIND` unset: set to the VPN address, it stops the app
  from starting whenever the VPN comes up after Docker. On Windows, if the page does not load, the VPN's network may be
  a public one, which the firewall rule from `setup` does not cover.
- **HTTPS**, if the VPN can publish a port of the computer under a name with a certificate (Tailscale calls this Serve;
  see your VPN's documentation). Point it at `http://127.0.0.1:8081`, then close every other way in `.env` and start
  the app again:

  ```
  APP_BIND=127.0.0.1
  COOKIE_SECURE=true
  ```

  Port 8081 then answers only on the computer itself, where the VPN connects to it, and the sign-in cookie travels over
  HTTPS only (`http://localhost:8081` on the computer keeps working). Other devices need the VPN at home too, since
  the Wi-Fi address no longer answers. In return a phone or tablet can install the app as an app, not only as a home
  screen shortcut.

A certificate from a public authority is recorded in public logs (Certificate Transparency), so the name it is issued
for, often your computer's and your VPN network's name, becomes public; the app and its data do not. Without such a VPN
feature, a reverse proxy with your own domain gives HTTPS too. The app works behind either without changes.

## Backups

A backup is a folder named after its date and time (`job-tracker_2026-12-01_200000`). It holds the database
(`database.dump`), every uploaded document (`files`) and a note of when and why it was made (`info.txt`). The 14 newest
are kept. Windows and Linux make the same backups, so either can restore the other's. Once the app holds your real job
search, keep backups somewhere that survives the computer, such as a cloud-synced folder (`BACKUP_DIR`).

To restore one, run `restore` with no folder (the newest backup) or with a folder, for example
`./job-tracker restore ~/Documents/Job\ Tracker\ backups/job-tracker_2026-12-01_200000`. It replaces all data in the app,
so it asks first.

## Updates

New features reach the app in releases: versions such as `v0.2.0`, listed with their changes on the project's
[Releases](https://github.com/Czyknk/job-tracker/releases) page. Each one comes as ready images, so nothing is built
on your computer. `update` then:

1. stops if this folder has local changes or is on a branch (it only runs the app);
2. looks for the newest release, shows what is new and backs up the data;
3. moves the folder to that release and lists new settings in `.env.example` that your `.env` does not have yet;
4. downloads and starts it, in seconds rather than minutes. Database changes (Flyway migrations) run on their own.

Pre-releases (`v0.2.0-rc.1`) are for trying a version and never installed by `update`.

If the new version does not work, `rollback` goes back to the previous version **and** the data from just before the
update. Anything entered since is lost, so it asks first. A previous release is downloaded again; a version from before
releases is built from source, which takes a few minutes.

A folder set up before releases existed still runs its old `update` once: it gets the newest `main`, but not the
releases, so until then the app is built from source. Run `update` a second time, which finds the release and says the
folder is up to date, then `start`: from then on the app runs from the release's images, and every update follows
releases.

### Without the command

The app also runs with Docker alone: from a release on the [Releases](https://github.com/Czyknk/job-tracker/releases)
page, download `docker-compose.yml` and `env.example` into a folder, save the second as `.env` and fill it in (see
[Install](#install)), then run `docker compose up -d`. It runs the newest release; `APP_IMAGE_TAG` in `.env` keeps it
to one (`0.2.0`). To update, change `APP_IMAGE_TAG` if you set it, then `docker compose pull` and
`docker compose up -d`. Backups, restore and rollback are left to you then: the `job-tracker` command does them.

## Moving to another folder or computer

**Another folder on the same computer** (for example, you first ran the app from the folder you develop in): the data
stays where it is. It lives in Docker under the project name `job-tracker-app`, which every folder shares, not in the
folder itself.

1. Copy `.env` from the old folder to the new one. Keep `DB_PASSWORD` and `S3_SECRET_KEY` as they are: the database
   and the storage keep the first ones they got.
2. In the new folder, run `./job-tracker setup` (on Windows `.\job-tracker setup`), so the shortcuts and the daily
   backup start the app from there, then `./job-tracker start`.
3. Delete the old folder, unless it is the one you develop in.

**Another computer**, or another system on the same one:

1. On the old one, run `./job-tracker backup` and copy the folder it prints to the new one (a cloud-synced
   `BACKUP_DIR` already has it there). Linux and Windows backups are the same, so this also works between them.
2. On the new one, [install](#install) the app, start it once, then run `./job-tracker restore "<that folder>"`.

## When something goes wrong

- **A command shows an error**: the window stays open with the message and, when the app does not start, the last lines
  of its log. The full log: `docker compose logs app` in the app folder.
- **Port 8081 is in use**: another program runs on it. Job Tracker from another folder does not count: it is the same
  app, and starting it from here replaces it. To see which program it is: `sudo ss -ltnp 'sport = :8081'` on Linux,
  `Get-Process -Id (Get-NetTCPConnection -LocalPort 8081).OwningProcess` in PowerShell on Windows.
- **The app keeps restarting with `password authentication failed for user "jobtracker"`**: the database was created
  earlier with another password. PostgreSQL keeps the password it got on its first start and ignores a later
  `DB_PASSWORD`. Every folder shares the same data (the project name `job-tracker-app`), so a trial run from another
  folder counts too. Either start over with an empty database, which **deletes everything in it**
  (`docker compose down -v`), or keep the data and give the database the password from `.env` (with the default
  `DB_USER` and `DB_NAME`):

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

- **A backup fails with "Could not create the backup folder"**: the backup folder cannot be written to. On Windows,
  ransomware protection (Controlled folder access) blocks Documents and Desktop. Set `BACKUP_DIR` in `.env` to
  another folder.
- **Docker is not running** (Linux): `start` offers to run `sudo systemctl start docker`. A permission error on the
  Docker socket means you are not in the `docker` group yet, or have not logged in again since joining it.
- **AI summaries fail with "AI provider is unreachable or timed out"** (Linux), although the provider works elsewhere:
  if the error comes at once, the app may have no DNS. When Docker starts with the computer before the Wi-Fi connects,
  the containers get no working DNS server and stay without one until they are restarted. The rest of the app looks up
  nothing on the internet, so it works. To check, look up the provider's host from `AI_BASE_URL`, for example:

  ```bash
  docker compose exec app getent hosts generativelanguage.googleapis.com
  ```

  No output means no DNS: `docker compose restart app` fixes it until the next time. To fix it for good, give Docker
  DNS servers that do not depend on the network you are in, in `/etc/docker/daemon.json` (if the file exists, add the
  setting to it), for example Quad9 and Cloudflare:

  ```json
  { "dns": ["9.9.9.9", "1.1.1.1"] }
  ```

  Then run `sudo systemctl restart docker`, which restarts every container on the computer. Some company networks block
  outside DNS servers; there, use theirs.
- **Another device cannot connect**: check that the app runs on the computer and the device is on the same network. Also
  check `APP_BIND` in `.env`: `127.0.0.1` keeps the app to the computer, and an address the computer no longer has
  stops it from starting. On Windows, check that the Wi-Fi is a private network and that the firewall rule was added
  in `setup`. Through a VPN, check that it is connected on both devices; with `APP_BIND=127.0.0.1` the other device
  needs the VPN's HTTPS address, at home too.
- **Forgot the password**: set `APP_ADMIN_RESET_PASSWORD=true` and a new `APP_ADMIN_PASSWORD` in `.env`, start the app,
  sign in, then remove `APP_ADMIN_RESET_PASSWORD` again. All other sessions are signed out.

## Removing it

`docker compose down` stops the app and keeps the data. `docker compose down -v` **deletes all data** (the database and
the documents), so make a backup first. Then remove what setup added and delete the folder:

- **Linux:** `./job-tracker setup remove` removes the app menu entry and the daily backup.
- **Windows:** delete the shortcuts, then run
  `powershell -ExecutionPolicy Bypass -File scripts\windows\schedule-backup.ps1 -Remove` and, if you added the firewall
  rule, `scripts\windows\allow-phone-access.ps1 -Remove` the same way.