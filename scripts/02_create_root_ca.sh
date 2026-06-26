#!/bin/bash
####################################################################
# 02_create_root_ca.sh
# Genere la cle privee (RSA 4096, protegee par mot de passe) et le
# certificat auto-signe de la Root CA (validite 10 ans).
####################################################################
set -e

CONFIG="../config/root-ca.cnf"

echo ">> [1/2] Generation de la cle privee de la Root CA (RSA 4096, AES-256)..."
openssl genrsa -aes256 -out root-ca/private/root.key.pem 4096
chmod 400 root-ca/private/root.key.pem

echo ">> [2/2] Generation du certificat auto-signe de la Root CA (validite 10 ans)..."
openssl req -config "$CONFIG" \
  -key root-ca/private/root.key.pem \
  -new -x509 -days 3650 -sha256 -extensions v3_ca \
  -out root-ca/certs/root.cert.pem \
  -subj "/C=MA/ST=Fes-Meknes/L=Meknes/O=MyOrg PKI Project/OU=Root Certificate Authority/CN=MyOrg Root CA"

chmod 444 root-ca/certs/root.cert.pem

echo ">> Certificat Root CA cree : root-ca/certs/root.cert.pem"
openssl x509 -noout -text -in root-ca/certs/root.cert.pem | head -20
