#!/bin/bash
####################################################################
# 03_create_intermediate_ca.sh
# Genere la cle privee et la CSR de l'Intermediate CA, puis fait
# signer ce CSR par la Root CA pour obtenir le certificat intermediaire.
# Construit ensuite le "certificat chaine" (chain.cert.pem).
####################################################################
set -e

ROOT_CONFIG="../config/root-ca.cnf"
INTERMEDIATE_CONFIG="../config/intermediate-ca.cnf"

echo ">> [1/3] Generation de la cle privee de l'Intermediate CA (RSA 4096)..."
openssl genrsa -aes256 -out intermediate-ca/private/intermediate.key.pem 4096
chmod 400 intermediate-ca/private/intermediate.key.pem

echo ">> [2/3] Generation de la CSR de l'Intermediate CA..."
openssl req -config "$INTERMEDIATE_CONFIG" -new -sha256 \
  -key intermediate-ca/private/intermediate.key.pem \
  -out intermediate-ca/csr/intermediate.csr.pem \
  -subj "/C=MA/ST=Fes-Meknes/L=Meknes/O=MyOrg PKI Project/OU=Intermediate Certificate Authority/CN=MyOrg Intermediate CA"

echo ">> [3/3] Signature de la CSR par la Root CA (validite 5 ans, pathlen:0)..."
openssl ca -config "$ROOT_CONFIG" -extensions v3_intermediate_ca \
  -days 1825 -notext -md sha256 -batch \
  -in intermediate-ca/csr/intermediate.csr.pem \
  -out intermediate-ca/certs/intermediate.cert.pem

chmod 444 intermediate-ca/certs/intermediate.cert.pem

echo ">> Construction de la chaine de confiance (intermediate + root)..."
cat intermediate-ca/certs/intermediate.cert.pem root-ca/certs/root.cert.pem \
  > intermediate-ca/certs/ca-chain.cert.pem
chmod 444 intermediate-ca/certs/ca-chain.cert.pem

echo ">> Verification de la chaine de confiance..."
openssl verify -CAfile root-ca/certs/root.cert.pem intermediate-ca/certs/intermediate.cert.pem

echo ">> Certificat Intermediate CA cree : intermediate-ca/certs/intermediate.cert.pem"
echo ">> Chaine complete disponible   : intermediate-ca/certs/ca-chain.cert.pem"
