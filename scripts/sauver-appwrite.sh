#!/usr/bin/env bash
# Sauvegarde et restauration complètes d'un Appwrite auto-hébergé (docker compose).
#
# Les conteneurs sont arrêtés le temps de la copie : c'est la seule façon d'avoir des volumes
# cohérents quelle que soit la base (MariaDB, MongoDB, ClickHouse…). Ils repartent toujours, même
# si la copie échoue. La sauvegarde contient le .env, donc la clé de chiffrement : à garder privée.
set -euo pipefail
umask 077
# DSM : docker est dans /usr/local/bin, parfois absent du PATH.
export PATH="$PATH:/usr/local/bin"

readonly OUTIL=alpine:3
readonly MARGE_KO=1048576

usage() {
    cat <<'AIDE'
Usage :
  scripts/sauver-appwrite.sh sauver <dossier-appwrite> [destination]
  scripts/sauver-appwrite.sh verifier <sauvegarde>
  scripts/sauver-appwrite.sh restaurer <sauvegarde> <dossier-appwrite>

<dossier-appwrite> contient docker-compose.yml et .env.
Destination par défaut : sauvegardes-appwrite, à côté de ce dossier.
AIDE
}

info() { printf '\n▶ %s\n' "$*"; }
echec() {
    printf 'Erreur : %s\n' "$*" >&2
    exit 1
}

# Commande dans un conteneur jetable, seul à pouvoir lire les volumes et les fichiers de root.
outil() { docker run --rm --network none "$@"; }

dossier_appwrite() {
    DOSSIER="$(cd "${1:?}" 2>/dev/null && pwd -P)" || echec "dossier introuvable : $1"
    [[ -f "$DOSSIER/docker-compose.yml" && -f "$DOSSIER/.env" ]] ||
        echec "docker-compose.yml ou .env absent de $DOSSIER"
    grep -q 'appwrite/appwrite' "$DOSSIER/docker-compose.yml" || echec "ce n'est pas un dossier Appwrite : $DOSSIER"
}

compose() { (cd "$DOSSIER" && docker compose "$@"); }

# ---------- Sauvegarde ----------

SERVICES=()
PARTIELLE=""

terminer() {
    local code=$?
    trap - EXIT
    # Avant tout message : le terminal a pu disparaître avec la connexion SSH.
    if ((${#SERVICES[@]})); then
        if compose start "${SERVICES[@]}" >/dev/null 2>&1; then
            info "Appwrite redémarré." || true
        else
            code=1
            printf 'Erreur : Appwrite n’a pas redémarré. À lancer dans %s : docker compose up -d\n' "$DOSSIER" >&2 || true
        fi
    fi
    if [[ -n "$PARTIELLE" && -d "$PARTIELLE" ]]; then
        printf 'Sauvegarde INCOMPLÈTE, à supprimer : %s\n' "$PARTIELLE" >&2 || true
    fi
    exit "$code"
}

sauver() {
    dossier_appwrite "${1:-}"
    local destination="${2:-$(dirname "$DOSSIER")/sauvegardes-appwrite}" nom finale ids volumes v taille total=0 libre
    mkdir -p "$destination" || echec "impossible de créer $destination"
    destination="$(cd "$destination" && pwd -P)"
    [[ "$destination/" != "$DOSSIER/"* ]] || echec "la destination doit être hors du dossier Appwrite."

    ids="$(compose ps -aq)"
    [[ -n "$ids" ]] || echec "aucun conteneur Appwrite pour $DOSSIER"
    # shellcheck disable=SC2086
    volumes="$(docker inspect -f '{{range .Mounts}}{{if eq .Type "volume"}}{{println .Name}}{{end}}{{end}}' $ids | sed '/^$/d' | sort -u)"
    [[ -n "$volumes" ]] || echec "aucun volume trouvé : rien à sauvegarder."

    info "Préparation (Appwrite tourne encore)"
    docker image inspect "$OUTIL" >/dev/null 2>&1 || docker pull -q "$OUTIL" >/dev/null
    for v in $volumes; do
        taille="$(outil -v "$v:/v:ro" "$OUTIL" du -sk /v | cut -f1)"
        total=$((total + taille))
        printf '  %-45s %s Mo\n' "$v" "$((taille / 1024))"
    done
    libre="$(df -Pk "$destination" | awk 'NR==2 {print $4}')"
    ((libre > total + MARGE_KO)) || echec "place insuffisante dans $destination : $((total / 1024)) Mo à copier, $((libre / 1024)) Mo libres."

    nom="$(date +%Y-%m-%d_%Hh%Mm%S)"
    finale="$destination/$nom"
    mkdir "$finale.incomplete"
    PARTIELLE="$finale.incomplete"
    trap terminer EXIT
    trap 'exit 129' HUP
    trap 'exit 130' INT
    trap 'exit 143' TERM

    info "Arrêt d'Appwrite"
    mapfile -t SERVICES < <(compose ps --services --status running)
    ((${#SERVICES[@]})) && compose stop -t 60 >/dev/null 2>&1

    info "Copie"
    mkdir "$PARTIELLE/volumes"
    printf '%s\n' "$volumes" >"$PARTIELLE/volumes.txt"
    # shellcheck disable=SC2086
    docker inspect -f '{{.Name}} {{.Config.Image}}' $ids | sort >"$PARTIELLE/versions.txt"
    outil -v "$DOSSIER:/d:ro" -v "$PARTIELLE:/s" "$OUTIL" tar --numeric-owner -czf /s/dossier.tar.gz -C /d .
    for v in $volumes; do
        printf '  %s\n' "$v"
        outil -v "$v:/v:ro" -v "$PARTIELLE:/s" "$OUTIL" tar --numeric-owner -czf "/s/volumes/$v.tar.gz" -C /v .
    done

    info "Redémarrage"
    if ((${#SERVICES[@]})); then
        compose start "${SERVICES[@]}" >/dev/null 2>&1 || echec "redémarrage refusé."
        SERVICES=()
    fi

    outil -v "$PARTIELLE:/s" "$OUTIL" sh -c \
        "cd /s && find . -type f ! -name empreintes.txt -exec sha256sum {} + > empreintes.txt && chown -R ${SUDO_UID:-$(id -u)}:${SUDO_GID:-$(id -g)} . && chmod -R go-rwx ."
    controler "$PARTIELLE"
    mv "$PARTIELLE" "$finale"
    PARTIELLE=""
    info "Sauvegarde prête : $finale ($(du -sh "$finale" | cut -f1))"
    echo "  Copie-la hors du NAS, dans un endroit privé : elle contient la clé de chiffrement."
}

# ---------- Vérification ----------

# Empreintes, puis lecture entière de chaque archive.
controler() {
    outil -v "$1:/s:ro" "$OUTIL" sh -c '
        cd /s && sha256sum -c empreintes.txt >/dev/null || exit 1
        while read -r v; do [ -f "volumes/$v.tar.gz" ] || exit 1; done < volumes.txt
        for a in dossier.tar.gz volumes/*.tar.gz; do tar -tzf "$a" >/dev/null || exit 1; done' ||
        echec "sauvegarde abîmée : $1"
}

sauvegarde() {
    SAUVEGARDE="$(cd "${1:?}" 2>/dev/null && pwd -P)" || echec "sauvegarde introuvable : $1"
    [[ -f "$SAUVEGARDE/empreintes.txt" ]] || echec "ce n'est pas une sauvegarde complète : $SAUVEGARDE"
}

verifier() {
    sauvegarde "${1:-}"
    controler "$SAUVEGARDE"
    info "Sauvegarde intacte : $SAUVEGARDE"
}

# ---------- Restauration ----------

restaurer() {
    sauvegarde "${1:-}"
    local cible="${2:?}" reponse v ecarte
    info "Contrôle de la sauvegarde"
    controler "$SAUVEGARDE"
    cible="${cible%/}"

    printf '\nTout ce qu’Appwrite a enregistré depuis cette sauvegarde sera PERDU.\n  %s → %s\nÉcrire « restaurer » pour continuer : ' "$SAUVEGARDE" "$cible"
    read -r reponse
    [[ "$reponse" == restaurer ]] || echec "abandon, rien n'a changé."

    if [[ -d "$cible" ]]; then
        dossier_appwrite "$cible"
        info "Arrêt d'Appwrite"
        compose down
        ecarte="$DOSSIER.avant-$(date +%Y-%m-%d_%Hh%Mm%S)"
        mv "$DOSSIER" "$ecarte"
        echo "  Dossier actuel gardé dans $ecarte"
        cible="$DOSSIER"
    fi
    mkdir -p "$cible"
    outil -v "$cible:/d" -v "$SAUVEGARDE:/s:ro" "$OUTIL" tar --numeric-owner -xzf /s/dossier.tar.gz -C /d
    dossier_appwrite "$cible"

    # Crée les volumes sous le nom et les étiquettes attendus par compose, sans rien démarrer.
    compose create >/dev/null
    info "Restauration des volumes"
    while read -r v; do
        printf '  %s\n' "$v"
        outil -v "$v:/v" -v "$SAUVEGARDE:/s:ro" "$OUTIL" sh -c \
            'find /v -mindepth 1 -maxdepth 1 -exec rm -rf {} + && tar --numeric-owner -xzf "/s/volumes/$1.tar.gz" -C /v' sh "$v"
    done <"$SAUVEGARDE/volumes.txt"
    compose up -d
    info "Appwrite restauré."
}

# ---------- Entrée ----------

case "${1:-}" in
    sauver) (($# == 2 || $# == 3)) || { usage; exit 2; } ;;
    verifier) (($# == 2)) || { usage; exit 2; } ;;
    restaurer) (($# == 3)) || { usage; exit 2; } ;;
    -h | --help | help) usage; exit 0 ;;
    *) usage; exit 2 ;;
esac

# Dès le début : une demande de mot de passe en cours de route laisserait Appwrite arrêté.
if ! docker info >/dev/null 2>&1; then
    [[ "$(id -u)" -ne 0 ]] || echec "Docker ne répond pas."
    exec sudo bash "${BASH_SOURCE[0]}" "$@"
fi
docker compose version >/dev/null || echec "docker compose introuvable : installer Container Manager."

"$@"
