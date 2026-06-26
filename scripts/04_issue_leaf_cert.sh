#!/bin/bash
####################################################################
# 04_issue_leaf_cert.sh
# Genere la cle privee + CSR d'un certificat final (leaf), puis le
# fait signer par l'Intermediate CA.
#
# Usage :
#   ./04_issue_leaf_cert.sh <type: server|client> <common_name> [SAN]
#
# Exemples :
#   ./04_issue_leaf_cert.sh server www.monsite.local "DNS:www.monsite.local,DNS:monsite.local"
#   ./04_issue_leaf_cert.sh client client1.local
####################################################################
set -e

TYPE=$1
CN=$2
SAN=${3:-"DNS:$CN"}

if [[ -z "$TYPE" || -z "$CN" ]]; then
  echo "Usage: $0 <server|client> <common_name> [SAN]"
  exit 1
fi

if [[ "$TYPE" != "server" && "$TYPE" != "client" ]]; then
  echo "Erreur: le type doit etre 'server' ou 'client'"
  exit 1
fi

INTERMEDIATE_CONFIG="../config/intermediate-ca.cnf"
SAFE_NAME=$(printf '%s' "$CN" | tr -c 'A-Za-z0-9._-' '_')

echo ">> [1/3] Generation de la cle privee pour '$CN' (RSA 2048)..."
openssl genrsa -out leaf-certs/private/${SAFE_NAME}.key.pem 2048
chmod 400 leaf-certs/private/${SAFE_NAME}.key.pem

echo ">> [2/3] Generation de la CSR pour '$CN'..."
openssl req -config "$INTERMEDIATE_CONFIG" -new -sha256 \
  -key leaf-certs/private/${SAFE_NAME}.key.pem \
  -out leaf-certs/csr/${SAFE_NAME}.csr.pem \
  -subj "/C=MA/ST=Fes-Meknes/L=Meknes/O=MyOrg PKI Project/OU=${TYPE^}s/CN=${CN}"

echo ">> [3/3] Signature de la CSR par l'Intermediate CA (extensions: ${TYPE}_cert, validite 1 an)..."

# On genere un fichier d'extension temporaire combinant les extensions
# statiques (${TYPE}_cert) avec le subjectAltName dynamique. On evite
# ainsi de referencer $ENV::SAN dans le fichier de config principal,
# ce qui casserait toute autre commande qui le charge.
EXT_FILE=$(mktemp)
if [[ "$TYPE" == "server" ]]; then
  cat > "$EXT_FILE" <<EOF
basicConstraints = CA:FALSE
nsCertType = server
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid,issuer:always
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = ${SAN}
EOF
else
  cat > "$EXT_FILE" <<EOF
basicConstraints = CA:FALSE
nsCertType = client
subjectKeyIdentifier = hash
authorityKeyIdentifier = keyid,issuer
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = clientAuth
EOF
fi

openssl ca -config "$INTERMEDIATE_CONFIG" \
  -extfile "$EXT_FILE" -days 365 -notext -md sha256 -batch \
  -in leaf-certs/csr/${SAFE_NAME}.csr.pem \
  -out leaf-certs/certs/${SAFE_NAME}.cert.pem

rm -f "$EXT_FILE"

chmod 444 leaf-certs/certs/${SAFE_NAME}.cert.pem

echo ">> Verification de la chaine complete..."
openssl verify -CAfile intermediate-ca/certs/ca-chain.cert.pem \
  leaf-certs/certs/${SAFE_NAME}.cert.pem

echo ">> Certificat cree : leaf-certs/certs/${SAFE_NAME}.cert.pem"
