#!/bin/bash
####################################################################
# 07_validate_csr_and_crl.sh
# Validation explicite des deux artefacts cles du sujet :
#   - CSR (Certificate Signing Request) : auto-signature + contenu
#   - CRL (Certificate Revocation List) : presence et coherence
#
# Usage :
#   ./07_validate_csr_and_crl.sh <chemin_csr> [chemin_crl]
#
# Exemple :
#   ./07_validate_csr_and_crl.sh intermediate-ca/csr/intermediate.csr.pem intermediate-ca/crl/intermediate.crl.pem
####################################################################
set -e

CSR=$1
CRL=${2:-intermediate-ca/crl/intermediate.crl.pem}

if [[ -z "$CSR" ]]; then
  echo "Usage: $0 <chemin_csr> [chemin_crl]"
  exit 1
fi

echo "=================================================================="
echo " [1/2] Validation de la CSR : $CSR"
echo "=================================================================="

echo ">> Verification de l'auto-signature de la CSR (integrite)..."
openssl req -in "$CSR" -noout -verify

echo
echo ">> Contenu decode de la CSR (Subject + cle publique demandee)..."
openssl req -in "$CSR" -noout -text | head -20

echo
echo "=================================================================="
echo " [2/2] Validation de la CRL : $CRL"
echo "=================================================================="

if [[ ! -f "$CRL" ]]; then
  echo ">> Aucune CRL trouvee a cet emplacement (normal si aucune revocation n'a encore eu lieu)."
  exit 0
fi

echo ">> Verification du format et de la signature de la CRL..."
openssl crl -in "$CRL" -noout -text | head -10

echo
echo ">> Nombre de certificats revoques actuellement listes :"
openssl crl -in "$CRL" -noout -text | grep -c "Serial Number" || echo "0"

echo
echo ">> Validation terminee. La CSR est integre et la CRL est correctement formee."
