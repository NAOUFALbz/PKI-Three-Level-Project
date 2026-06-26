#!/bin/bash
####################################################################
# 05_revoke_and_crl.sh
# Revoque un certificat leaf via l'Intermediate CA puis regenere
# la CRL (Certificate Revocation List) de l'Intermediate CA.
#
# Usage :
#   ./05_revoke_and_crl.sh <chemin_du_certificat_a_revoquer>
#
# Exemple :
#   ./05_revoke_and_crl.sh leaf-certs/certs/www_monsite_local.cert.pem
####################################################################
set -e

CERT=$1
INTERMEDIATE_CONFIG="../config/intermediate-ca.cnf"

if [[ -z "$CERT" ]]; then
  echo "Usage: $0 <chemin_du_certificat_a_revoquer>"
  exit 1
fi

echo ">> [1/2] Revocation du certificat $CERT..."
openssl ca -config "$INTERMEDIATE_CONFIG" -revoke "$CERT"

echo ">> [2/2] Regeneration de la CRL de l'Intermediate CA..."
openssl ca -config "$INTERMEDIATE_CONFIG" -gencrl -out intermediate-ca/crl/intermediate.crl.pem

echo ">> CRL mise a jour : intermediate-ca/crl/intermediate.crl.pem"
openssl crl -in intermediate-ca/crl/intermediate.crl.pem -noout -text | head -15

echo
echo ">> Verification du certificat avec controle de revocation (doit echouer/etre 'revoked')..."
cat intermediate-ca/certs/ca-chain.cert.pem intermediate-ca/crl/intermediate.crl.pem \
  > intermediate-ca/certs/ca-chain-with-crl.cert.pem
openssl verify -crl_check \
  -CAfile intermediate-ca/certs/ca-chain-with-crl.cert.pem \
  "$CERT" || echo ">> (Resultat attendu: certificat marque comme REVOKED)"
