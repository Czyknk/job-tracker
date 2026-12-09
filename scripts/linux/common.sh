# Shared helpers of the Job Tracker scripts for Linux (bash). Sourced, not run: . "$SCRIPT_DIR/common.sh"
# The Windows scripts (scripts/windows) do the same things, and both make and read the same backups.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# The repository folder: scripts/linux is two levels below it
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
APP_PORT=8081

if [[ -t 1 ]]; then
    GREEN=$'\e[32m' RED=$'\e[31m' YELLOW=$'\e[33m' RESET=$'\e[0m'
else
    GREEN='' RED='' YELLOW='' RESET=''
fi

say() { printf '  %s\n' "$*"; }
success() { printf '  %s%s%s\n' "$GREEN" "$*" "$RESET"; }
warn() { printf '  %s%s%s\n' "$YELLOW" "$*" "$RESET"; }
problem() { printf '\n  %s%s%s\n' "$RED" "$*" "$RESET" >&2; }

# With --pause (the desktop launcher's terminal window), wait for Enter before the window closes
PAUSE=0 PAUSED=0
pause_if_asked() {
    if [[ $PAUSE -eq 1 && $PAUSED -eq 0 ]]; then
        PAUSED=1
        printf '\n'
        read -r -p '  Press Enter to close ' _ || true
    fi
}

# Prints the message, then stops the script (after a pause when asked)
fail() {
    problem "$*"
    pause_if_asked
    exit 1
}

docker_running() { docker info --format '{{.ServerVersion}}' > /dev/null 2>&1; }

# Docker runs as a system service on Linux; it can be started here only with sudo, so it asks first (in a terminal)
ensure_docker() {
    if ! command -v docker > /dev/null 2>&1; then
        fail 'Docker is not installed (on Arch: sudo pacman -S docker docker-compose docker-buildx).'
    fi
    docker_running && return 0
    if [[ -t 0 ]] && command -v systemctl > /dev/null 2>&1; then
        read -r -p '  Docker is not running. Start it now (sudo systemctl start docker)? [Y/n] ' answer || answer=n
        if [[ ! $answer =~ ^[nN] ]]; then
            sudo systemctl start docker
            for _ in $(seq 1 30); do
                docker_running && return 0
                sleep 1
            done
        fi
    fi
    docker_running || fail 'Docker is not running: sudo systemctl start docker (and enable it to start with the system).'
}

# docker compose in the repository folder
compose() { (cd "$REPO_ROOT" && docker compose "$@"); }

# A value from the .env file of the repository ($2 when it is missing)
dotenv_value() {
    local name=$1 default=${2:-} value=''
    if [[ -f $REPO_ROOT/.env ]]; then
        value=$(sed -n "s/^[[:space:]]*$name[[:space:]]*=[[:space:]]*//p" "$REPO_ROOT/.env" | head -n 1 |
            sed 's/[[:space:]]\{1,\}#.*$//; s/[[:space:]]*$//')
    fi
    printf '%s' "${value:-$default}"
}

# The version this folder has checked out decides how the app runs. A release tag (v0.1.0) runs that release's
# published images (APP_IMAGE_TAG for docker-compose.yml); any other commit, e.g. one from before releases or your
# own, is built from this folder (docker-compose.build.yml), with the commit and its date shown in Settings.
# APP_RELEASE is the tag, empty when building. UP_BUILD holds what "compose up" needs for it: --build when building,
# since an image built earlier may come from other code (a checkout without a build, a release's images replaced by an
# older build); unchanged code costs seconds, from the build cache. Call it again after checking out another version.
use_checked_out_version() {
    APP_RELEASE=$(git -C "$REPO_ROOT" describe --tags --exact-match --match 'v[0-9]*' HEAD 2> /dev/null || true)
    if [[ -n $APP_RELEASE ]]; then
        export APP_IMAGE_TAG=${APP_RELEASE#v}
        unset COMPOSE_FILE APP_VERSION APP_DATE
        UP_BUILD=()
    else
        UP_BUILD=(--build)
        unset APP_IMAGE_TAG
        # Relative to the repository folder, where compose() runs
        export COMPOSE_FILE=docker-compose.yml:docker-compose.build.yml
        APP_VERSION=$(git -C "$REPO_ROOT" rev-parse --short HEAD 2> /dev/null || true)
        APP_DATE=$(git -C "$REPO_ROOT" log -1 --format=%cs 2> /dev/null || true)
        export APP_VERSION APP_DATE
    fi
}

# The address other devices in the network use (the source address of the default route); empty without a network.
# It never fails: under set -e a failing lan=$(lan_address) would end the script.
lan_address() {
    if command -v ip > /dev/null 2>&1; then
        ip -4 route get 1.1.1.1 2> /dev/null | awk '{ for (i = 1; i < NF; i++) if ($i == "src") { print $(i + 1); exit } }' || true
    elif command -v hostname > /dev/null 2>&1; then
        hostname -I 2> /dev/null | awk '{ print $1 }' || true
    fi
}

# The address APP_BIND limits the app port to (docker-compose.yml); empty means every address. As for Compose, an
# environment variable wins over .env.
app_bind() { printf '%s' "${APP_BIND:-$(dotenv_value APP_BIND '')}"; }

# The address other devices open: the network address, or the one APP_BIND names; empty when APP_BIND keeps the app
# to this computer, or without a network
address_for_other_devices() {
    local bind
    bind=$(app_bind)
    case $bind in
        '' | 0.0.0.0 | '::') lan_address ;;
        127.* | ::1 | localhost) ;;
        *) printf '%s' "$bind" ;;
    esac
}

# An absolute path, relative to the current folder or to $2. compose() runs in the repository folder, so a relative
# path would mean one folder to mkdir and [[ -f ]] here and another to docker compose cp.
absolute_path() { (cd "${2:-.}" && realpath -m -- "$1"); }

# Where backups go, as an absolute path: the given folder (relative to the current one), else BACKUP_DIR from .env
# (relative to the repository folder, as for Docker Compose), else Documents/Job Tracker backups
backup_root() {
    if [[ -n ${1:-} ]]; then absolute_path "$1"; return; fi
    local configured
    configured=$(dotenv_value BACKUP_DIR '')
    if [[ -n $configured ]]; then absolute_path "$configured" "$REPO_ROOT"; return; fi
    local documents
    documents=$(xdg-user-dir DOCUMENTS 2> /dev/null || true)
    printf '%s/Job Tracker backups' "${documents:-$HOME/Documents}"
}

# The backup folders under $1, newest first
list_backups() {
    local root=$1 folder
    [[ -d $root ]] || return 0
    for folder in "$root"/job-tracker_*; do
        [[ -f $folder/database.dump ]] && printf '%s\n' "$folder"
    done | sort -r
}

# A value from a backup's info.txt: backup_info <folder> <key>
backup_info() { sed -n "s/^$2=//p" "$1/info.txt" 2> /dev/null | head -n 1; }

# Asks before a step that replaces data; only the word "yes" goes on
confirm_replace() {
    printf '\n  %s%s%s\n' "$YELLOW" "$1" "$RESET"
    local answer
    read -r -p '  Type yes to go on: ' answer || answer=''
    [[ $answer == yes ]]
}

# The services of the app that are running now
running_services() { compose ps --status running --services 2> /dev/null || true; }

# A backup of the database (pg_dump) and the uploaded files (mc mirror) into a new dated folder under $1, for the
# reason $2. The database and the storage are started for it when they are not running, and stopped again
# afterwards. The folder is left in BACKUP_FOLDER.
new_backup() {
    local root=$1 reason=$2 bucket running folder commit
    bucket=$(dotenv_value S3_BUCKET job-tracker)
    running=$(running_services)
    compose up -d --wait db minio

    folder="$root/job-tracker_$(date +%Y-%m-%d_%H%M%S)"
    mkdir -p "$folder"
    # bash ignores set -e inside a subshell that is part of a condition (if, ||), so the status is read afterwards
    local status=0
    set +e
    (
        set -e
        say 'Backing up the database...'
        compose exec -T db sh -c 'pg_dump -U $POSTGRES_USER -d $POSTGRES_DB -Fc -f /tmp/job-tracker.dump'
        compose cp db:/tmp/job-tracker.dump "$folder/database.dump"
        compose exec -T db rm -f /tmp/job-tracker.dump

        say 'Backing up the uploaded files...'
        # Plain files, one per document, so the backup does not depend on the storage's own format
        compose exec -T minio sh -c "mc alias set backup http://localhost:9000 \$MINIO_ROOT_USER \$MINIO_ROOT_PASSWORD > /dev/null && rm -rf /tmp/files && mkdir -p /tmp/files && if mc ls backup/$bucket > /dev/null 2>&1; then mc mirror --quiet backup/$bucket /tmp/files; fi"
        compose cp minio:/tmp/files "$folder/files"
        compose exec -T minio rm -rf /tmp/files
    )
    status=$?
    set -e
    if [[ $status -ne 0 ]]; then
        rm -rf "$folder"
        stop_unless_running "$running"
        fail 'The backup failed.'
    fi

    commit=$(git -C "$REPO_ROOT" rev-parse HEAD 2> /dev/null || true)
    printf 'created=%s\nreason=%s\ncommit=%s\nbucket=%s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$reason" "$commit" "$bucket" \
        > "$folder/info.txt"
    stop_unless_running "$running"
    BACKUP_FOLDER=$folder
}

# Stops db and minio again when they were not running before ($1: the services that were)
stop_unless_running() {
    local running=$1 service to_stop=()
    for service in db minio; do
        grep -qx "$service" <<< "$running" || to_stop+=("$service")
    done
    if [[ ${#to_stop[@]} -gt 0 ]]; then compose stop "${to_stop[@]}"; fi
}

# Replaces the database and the uploaded files with the ones in a backup folder, then starts the whole app again
restore_backup() {
    local backup=$1 bucket
    bucket=$(backup_info "$backup" bucket)
    bucket=${bucket:-$(dotenv_value S3_BUCKET job-tracker)}

    say 'Stopping the app...'
    compose stop web app
    compose up -d --wait db minio

    say 'Restoring the database...'
    compose cp "$backup/database.dump" db:/tmp/job-tracker.dump
    compose exec -T db sh -c 'pg_restore -U $POSTGRES_USER -d $POSTGRES_DB --clean --if-exists --no-owner /tmp/job-tracker.dump'
    compose exec -T db rm -f /tmp/job-tracker.dump

    say 'Restoring the uploaded files...'
    compose exec -T minio rm -rf /tmp/files
    if [[ -d $backup/files ]]; then
        compose cp "$backup/files" minio:/tmp/files
    else
        compose exec -T minio mkdir -p /tmp/files
    fi
    # --remove: files added after the backup go, so storage matches the restored database
    compose exec -T minio sh -c "mc alias set backup http://localhost:9000 \$MINIO_ROOT_USER \$MINIO_ROOT_PASSWORD > /dev/null && mc mb --ignore-existing backup/$bucket > /dev/null && mc mirror --quiet --overwrite --remove /tmp/files backup/$bucket && rm -rf /tmp/files"

    say 'Starting the app...'
    use_checked_out_version
    compose up -d --wait "${UP_BUILD[@]}"
}
