#!/bin/bash
####################################################################
# 01_init_pki.sh
# Initialise l'arborescence complete de la PKI a trois niveaux :
#   root-ca/  -> Autorite racine (auto-signee)
#   intermediate-ca/ -> Autorite intermediaire (signee par la Root CA)
#   leaf-certs/ -> Certificats finaux (serveurs / clients)
####################################################################
set -e

echo ">> Initialisation de l'arborescence de la PKI..."

# --- Root CA ---
mkdir -p root-ca/{certs,crl,newcerts,private,csr}
chmod 700 root-ca/private
touch root-ca/index.txt
echo 1000 > root-ca/serial
echo 1000 > root-ca/crlnumber

# --- Intermediate CA ---
mkdir -p intermediate-ca/{certs,crl,newcerts,private,csr}
chmod 700 intermediate-ca/private
touch intermediate-ca/index.txt
echo 1000 > intermediate-ca/serial
echo 1000 > intermediate-ca/crlnumber

# --- Leaf certificates (serveurs / clients) ---
mkdir -p leaf-certs/{certs,private,csr}
chmod 700 leaf-certs/private

echo ">> Arborescence creee avec succes :"
find root-ca intermediate-ca leaf-certs -maxdepth 1 -type d | sort
