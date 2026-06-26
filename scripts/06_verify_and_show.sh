#!/bin/bash
####################################################################
# 06_verify_and_show.sh
# Verifie la chaine de confiance complete d'un certificat leaf et
# affiche son contenu detaille (sujet, emetteur, validite, extensions).
#
# Usage :
#   ./06_verify_and_show.sh <chemin_du_certificat>
####################################################################
set -e

CERT=$1

if [[ -z "$CERT" ]]; then
  echo "Usage: $0 <chemin_du_certificat>"
  exit 1
fi

echo "=================================================================="
echo " Verification de la chaine de confiance pour : $CERT"
echo "=================================================================="
openssl verify -CAfile intermediate-ca/certs/ca-chain.cert.pem "$CERT"

echo
echo "=================================================================="
echo " Contenu detaille du certificat"
echo "=================================================================="
openssl x509 -in "$CERT" -text -noout
