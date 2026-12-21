#!/usr/bin/env bash
# Installation, mise à jour et retour arrière de solfa sur le NAS (Synology), avec les images
# publiées sur GHCR par .github/workflows/image.yml. Le NAS ne construit rien.
#
# La version en service est celle du commit extrait : TAG=sha-<commit> dans deploiement/.env.
# À lancer en SSH depuis le clone, sans sudo : le script l'appelle pour Docker si besoin.
set -euo pipefail

RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
readonly RACINE
readonly SCRIPT="$RACINE/scripts/nas.sh"
readonly COMPOSE="$RACINE/deploiement/compose.yml"
readonly ENV="$RACINE/deploiement/.env"
readonly ATTENTE_IMAGE="${NAS_ATTENTE_IMAGE:-1200}"
readonly ATTENTE_DEMARRAGE=60
# DSM : docker est dans /usr/local/bin, parfois absent du PATH.
export PATH="$PATH:/usr/local/bin"

DOCKER=(docker)

usage() {
    cat <<'AIDE'
Usage : scripts/nas.sh <commande>

  install            premier démarrage
  update             git pull, image du nouveau commit, redémarrage, vérifications
  rollback [commit]  revient à la version précédente (ou au commit donné)
  status             version et état du conteneur
  logs               suit les journaux
  compose <args>     docker compose sur solfa (ex. compose down)
AIDE
}

info() { printf '\n▶ %s\n' "$*"; }
echec() {
    printf 'Erreur : %s\n' "$*" >&2
    exit 1
}

preparer() {
    [[ "$(id -u)" -ne 0 ]] || echec "lancer sans sudo, en tant que propriétaire du dossier."
    docker info >/dev/null 2>&1 || DOCKER=(sudo docker)
    "${DOCKER[@]}" compose version >/dev/null || echec "docker compose introuvable : installer Container Manager."
}

compose() { "${DOCKER[@]}" compose -f "$COMPOSE" "$@"; }

# ---------- deploiement/.env ----------

valeur() {
    [[ -f "$ENV" ]] || return 0
    sed -n "s/^$1=//p" "$ENV" | tail -n 1
}

# Remplace ou ajoute une variable, sans toucher aux autres (WEB_PORT, par exemple).
regler() {
    local temp
    temp="$(mktemp "$ENV.XXXXXX")"
    if [[ -f "$ENV" ]]; then grep -v "^$1=" "$ENV" >"$temp" || true; fi
    printf '%s=%s\n' "$1" "$2" >>"$temp"
    mv "$temp" "$ENV"
}

# ---------- Versions ----------

version_de() {
    local commit
    commit="$(git -C "$RACINE" rev-parse --verify --quiet "$1^{commit}")" || return 1
    printf '%s' "${commit:0:7}"
}

# Commit dont vient le conteneur en marche, vide s'il n'y en a pas.
version_en_service() {
    local id revision
    [[ -n "$(valeur TAG)" ]] || return 0
    id="$(compose ps --quiet solfa)"
    [[ -n "$id" ]] || return 0
    revision="$("${DOCKER[@]}" inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$id")"
    printf '%s' "${revision:0:7}"
}

# ---------- Déploiement ----------

# L'image arrive quelques minutes après une fusion : nouvel essai jusqu'à sa publication.
telecharger() {
    local limite=$((SECONDS + ATTENTE_IMAGE)) annonce=false sortie image
    image="$(valeur IMAGE)"
    image="${image:-ghcr.io/j-dudek/solfa}:sha-$1"
    info "Téléchargement de $image"
    until sortie="$("${DOCKER[@]}" pull --quiet "$image" 2>&1)"; do
        if [[ "$annonce" == false ]]; then
            printf '%s\n' "$sortie" >&2
            echo "Pas encore disponible : nouvel essai toutes les 20 s (Ctrl+C pour arrêter)."
            echo "Si l'accès est refusé (denied) : sudo docker login ghcr.io, avec un jeton read:packages."
            annonce=true
        fi
        ((SECONDS < limite)) ||
            echec "image introuvable. Voir le workflow « Image » dans l'onglet Actions. La version en service n'a pas changé."
        sleep 20
    done
}

verifier() {
    local limite=$((SECONDS + ATTENTE_DEMARRAGE)) adresse
    adresse="$(compose port solfa 8080)" || echec "le conteneur n'a pas démarré : scripts/nas.sh logs"
    until curl -fsS --max-time 5 "http://$adresse/" 2>/dev/null | grep -q '<app-root'; do
        ((SECONDS < limite)) || echec "solfa ne répond pas sur http://$adresse : scripts/nas.sh logs, ou rollback."
        sleep 2
    done
    [[ "$(version_en_service)" == "$1" ]] || echec "le conteneur ne tourne pas sur $1."
    echo "Version $1 en service, répond sur http://$adresse"
}

deployer() {
    local version="$1" avant
    avant="$(version_en_service)"
    telecharger "$version"
    if [[ -n "$avant" && "$avant" != "$version" ]]; then regler PRECEDENTE "$avant"; fi
    regler TAG "sha-$version"
    info "Démarrage"
    compose up --detach --remove-orphans
    verifier "$version"
    nettoyer
}

# Ne garde que les images de la version en service et de la précédente.
nettoyer() {
    local depot image
    depot="$(valeur IMAGE)"
    depot="${depot:-ghcr.io/j-dudek/solfa}"
    while read -r image; do
        case "$image" in
            "$depot:$(valeur TAG)" | "$depot:sha-$(valeur PRECEDENTE)") ;;
            *) "${DOCKER[@]}" rmi "$image" >/dev/null || true ;;
        esac
    done < <("${DOCKER[@]}" image ls --format '{{.Repository}}:{{.Tag}}' "$depot")
}

# ---------- Commandes ----------

update() {
    [[ -n "$(valeur TAG)" ]] || echec "pas encore installé : scripts/nas.sh install"
    info "Recherche d'une nouvelle version"
    git -C "$RACINE" diff --quiet HEAD || echec "fichiers modifiés dans le clone : voir git status."
    # Après un retour arrière, le clone est sur un commit figé.
    git -C "$RACINE" symbolic-ref --quiet HEAD >/dev/null || git -C "$RACINE" checkout --quiet main
    git -C "$RACINE" pull --ff-only --quiet
    # La suite avec le script tout juste tiré : la procédure a pu changer.
    exec bash "$SCRIPT" suite-update
}

suite_update() {
    local version avant reponse=""
    version="$(version_de HEAD)"
    avant="$(version_en_service)"
    if [[ "$avant" == "$version" ]]; then
        echo "Déjà à jour."
        verifier "$version"
        return
    fi
    if [[ -n "$avant" ]] && version_de "$avant" >/dev/null &&
        ! git -C "$RACINE" diff --quiet "$avant" "$version" -- appwrite; then
        echo "Le dossier appwrite/ a changé : tables et fonctions sont à pousser avant le site."
        read -r -p "Est-ce fait ? [o/N] " reponse || true
        [[ "$reponse" =~ ^[oO]$ ]] || echec "arrêt, la version $avant reste en service. Relancer update ensuite."
    fi
    deployer "$version"
    [[ -z "$avant" ]] || echo "Avant : $avant. En cas de problème : scripts/nas.sh rollback"
}

rollback() {
    local cible="${1:-$(valeur PRECEDENTE)}" version
    [[ -n "$cible" ]] || echec "aucune version précédente notée : préciser le commit."
    version="$(version_de "${cible#sha-}")" || echec "commit $cible inconnu du clone."
    git -C "$RACINE" diff --quiet HEAD || echec "fichiers modifiés dans le clone : voir git status."
    deployer "$version"
    git -C "$RACINE" checkout --quiet --detach "$version"
    echo "scripts/nas.sh update reviendra à la dernière version."
}

status() {
    echo "Commit extrait     : $(version_de HEAD)"
    echo "Version en service : $(version_en_service)"
    echo "Version précédente : $(valeur PRECEDENTE)"
    [[ -z "$(valeur TAG)" ]] || compose ps
}

main() {
    local commande="${1:-help}"
    [[ $# -eq 0 ]] || shift
    case "$commande" in
        install | update | suite-update | rollback | status | logs | compose) preparer ;;
        help | -h | --help)
            usage
            return
            ;;
        *)
            usage >&2
            exit 2
            ;;
    esac
    case "$commande" in
        install) deployer "$(version_de HEAD)" ;;
        update) update ;;
        suite-update) suite_update ;;
        rollback) rollback "$@" ;;
        status) status ;;
        logs) compose logs --follow --tail 100 ;;
        compose) compose "$@" ;;
    esac
}

# Sur la même ligne : bash ne relit pas ce fichier, que git pull a pu remplacer.
main "$@"; exit
