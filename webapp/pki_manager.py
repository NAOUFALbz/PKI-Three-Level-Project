"""
pki_manager.py
----------------
Couche d'acces a la PKI a trois niveaux pour l'interface web Flask.

Ce module n'utilise PAS la bibliotheque Python `cryptography` : il pilote
les memes commandes OpenSSL en ligne de commande que les scripts bash du
dossier `scripts/`, via subprocess. L'interface web est donc une couche
de gestion par-dessus l'outillage OpenSSL standard, pas une reimplementation
parallele.
"""
import os
import re
import subprocess
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PKI_ROOT = os.path.join(BASE_DIR, "pki-data")
CONFIG_DIR = os.path.join(BASE_DIR, "config")

ROOT_CONFIG = os.path.join(CONFIG_DIR, "root-ca.cnf")
INTERMEDIATE_CONFIG = os.path.join(CONFIG_DIR, "intermediate-ca.cnf")

ROOT_DIR = os.path.join(PKI_ROOT, "root-ca")
INTERMEDIATE_DIR = os.path.join(PKI_ROOT, "intermediate-ca")
LEAF_DIR = os.path.join(PKI_ROOT, "leaf-certs")

ROOT_KEY = os.path.join(ROOT_DIR, "private", "root.key.pem")
ROOT_CERT = os.path.join(ROOT_DIR, "certs", "root.cert.pem")
INTERMEDIATE_KEY = os.path.join(INTERMEDIATE_DIR, "private", "intermediate.key.pem")
INTERMEDIATE_CERT = os.path.join(INTERMEDIATE_DIR, "certs", "intermediate.cert.pem")
INTERMEDIATE_CSR = os.path.join(INTERMEDIATE_DIR, "csr", "intermediate.csr.pem")
CHAIN_CERT = os.path.join(INTERMEDIATE_DIR, "certs", "ca-chain.cert.pem")
CRL_PATH = os.path.join(INTERMEDIATE_DIR, "crl", "intermediate.crl.pem")


class PKIError(Exception):
    """Erreur levee lorsque une commande OpenSSL echoue."""
    def __init__(self, message, command=None, output=None):
        super().__init__(message)
        self.command = command
        self.output = output


def _safe_name(name: str) -> str:
    """Transforme un Common Name en nom de fichier sur."""
    return re.sub(r"[^A-Za-z0-9._-]", "_", name)


def _run(cmd, passphrase_env=None, cwd=None):
    """
    Execute une commande OpenSSL.
    `passphrase_env` : dict {NOM_VAR: valeur} injecte dans l'environnement
    du sous-processus uniquement (jamais sur la ligne de commande visible),
    pour pouvoir utiliser -passin env:NOM_VAR / -passout env:NOM_VAR.
    """
    env = os.environ.copy()
    if passphrase_env:
        env.update(passphrase_env)

    result = subprocess.run(
        cmd, cwd=cwd or PKI_ROOT, env=env,
        capture_output=True, text=True
    )
    printable_cmd = " ".join(cmd)
    if result.returncode != 0:
        raise PKIError(
            f"La commande a echoue (code {result.returncode})",
            command=printable_cmd,
            output=(result.stdout + "\n" + result.stderr).strip(),
        )
    return printable_cmd, (result.stdout + result.stderr).strip()


def ensure_directories():
    """Cree l'arborescence complete de la PKI si elle n'existe pas encore."""
    created = False
    for d in [
        os.path.join(ROOT_DIR, "certs"), os.path.join(ROOT_DIR, "crl"),
        os.path.join(ROOT_DIR, "newcerts"), os.path.join(ROOT_DIR, "private"),
        os.path.join(ROOT_DIR, "csr"),
        os.path.join(INTERMEDIATE_DIR, "certs"), os.path.join(INTERMEDIATE_DIR, "crl"),
        os.path.join(INTERMEDIATE_DIR, "newcerts"), os.path.join(INTERMEDIATE_DIR, "private"),
        os.path.join(INTERMEDIATE_DIR, "csr"),
        os.path.join(LEAF_DIR, "certs"), os.path.join(LEAF_DIR, "private"),
        os.path.join(LEAF_DIR, "csr"),
    ]:
        if not os.path.isdir(d):
            os.makedirs(d, exist_ok=True)
            created = True

    for db_file, default in [
        (os.path.join(ROOT_DIR, "index.txt"), ""),
        (os.path.join(INTERMEDIATE_DIR, "index.txt"), ""),
        (os.path.join(ROOT_DIR, "serial"), "1000\n"),
        (os.path.join(INTERMEDIATE_DIR, "serial"), "1000\n"),
        (os.path.join(ROOT_DIR, "crlnumber"), "1000\n"),
        (os.path.join(INTERMEDIATE_DIR, "crlnumber"), "1000\n"),
    ]:
        if not os.path.exists(db_file):
            with open(db_file, "w") as f:
                f.write(default)
            created = True

    try:
        os.chmod(os.path.join(ROOT_DIR, "private"), 0o700)
        os.chmod(os.path.join(INTERMEDIATE_DIR, "private"), 0o700)
        os.chmod(os.path.join(LEAF_DIR, "private"), 0o700)
    except OSError:
        pass
    return created


def is_initialized():
    return os.path.isdir(PKI_ROOT) and os.path.isdir(ROOT_DIR)


def root_ca_exists():
    return os.path.isfile(ROOT_CERT)


def intermediate_ca_exists():
    return os.path.isfile(INTERMEDIATE_CERT)


def create_root_ca(passphrase, common_name, org, country, days):
    """Genere la cle privee (RSA 4096, chiffree) et le certificat auto-signe de la Root CA."""
    ensure_directories()
    if root_ca_exists():
        raise PKIError("La Root CA existe deja.")

    cmds = []

    cmd1 = ["openssl", "genrsa", "-aes256", "-passout", "env:ROOT_PASS",
            "-out", ROOT_KEY, "4096"]
    c, _ = _run(cmd1, passphrase_env={"ROOT_PASS": passphrase})
    cmds.append(c)
    os.chmod(ROOT_KEY, 0o400)

    subject = f"/C={country}/O={org}/OU=Root Certificate Authority/CN={common_name}"
    cmd2 = [
        "openssl", "req", "-config", ROOT_CONFIG,
        "-key", ROOT_KEY, "-passin", "env:ROOT_PASS",
        "-new", "-x509", "-days", str(days), "-sha256", "-extensions", "v3_ca",
        "-out", ROOT_CERT, "-subj", subject,
    ]
    c, _ = _run(cmd2, passphrase_env={"ROOT_PASS": passphrase})
    cmds.append(c)
    os.chmod(ROOT_CERT, 0o444)

    return cmds


def create_intermediate_ca(root_passphrase, intermediate_passphrase, common_name, org, country, days):
    """Genere la cle/CSR de l'Intermediate CA puis la fait signer par la Root CA."""
    if not root_ca_exists():
        raise PKIError("La Root CA doit etre creee avant l'Intermediate CA.")
    if intermediate_ca_exists():
        raise PKIError("L'Intermediate CA existe deja.")

    cmds = []

    cmd1 = ["openssl", "genrsa", "-aes256", "-passout", "env:INTER_PASS",
            "-out", INTERMEDIATE_KEY, "4096"]
    c, _ = _run(cmd1, passphrase_env={"INTER_PASS": intermediate_passphrase})
    cmds.append(c)
    os.chmod(INTERMEDIATE_KEY, 0o400)

    subject = f"/C={country}/O={org}/OU=Intermediate Certificate Authority/CN={common_name}"
    cmd2 = [
        "openssl", "req", "-config", INTERMEDIATE_CONFIG, "-new", "-sha256",
        "-key", INTERMEDIATE_KEY, "-passin", "env:INTER_PASS",
        "-out", INTERMEDIATE_CSR, "-subj", subject,
    ]
    c, _ = _run(cmd2, passphrase_env={"INTER_PASS": intermediate_passphrase})
    cmds.append(c)

    cmd3 = [
        "openssl", "ca", "-config", ROOT_CONFIG, "-extensions", "v3_intermediate_ca",
        "-days", str(days), "-notext", "-md", "sha256", "-batch",
        "-passin", "env:ROOT_PASS",
        "-in", INTERMEDIATE_CSR, "-out", INTERMEDIATE_CERT,
    ]
    c, _ = _run(cmd3, passphrase_env={"ROOT_PASS": root_passphrase})
    cmds.append(c)
    os.chmod(INTERMEDIATE_CERT, 0o444)

    with open(CHAIN_CERT, "w") as out:
        out.write(open(INTERMEDIATE_CERT).read())
        out.write(open(ROOT_CERT).read())
    os.chmod(CHAIN_CERT, 0o444)

    return cmds


def issue_leaf_cert(intermediate_passphrase, cert_type, common_name, org, country, san, days):
    """Genere la cle/CSR d'un certificat final puis le fait signer par l'Intermediate CA."""
    if not intermediate_ca_exists():
        raise PKIError("L'Intermediate CA doit etre creee avant d'emettre des certificats.")
    if cert_type not in ("server", "client"):
        raise PKIError("Type de certificat invalide (server ou client attendu).")

    safe = _safe_name(common_name)
    key_path = os.path.join(LEAF_DIR, "private", f"{safe}.key.pem")
    csr_path = os.path.join(LEAF_DIR, "csr", f"{safe}.csr.pem")
    cert_path = os.path.join(LEAF_DIR, "certs", f"{safe}.cert.pem")

    if os.path.exists(cert_path):
        raise PKIError(f"Un certificat existe deja pour '{common_name}'.")

    cmds = []

    cmd1 = ["openssl", "genrsa", "-out", key_path, "2048"]
    c, _ = _run(cmd1)
    cmds.append(c)
    os.chmod(key_path, 0o400)

    ou = "Servers" if cert_type == "server" else "Clients"
    subject = f"/C={country}/O={org}/OU={ou}/CN={common_name}"
    cmd2 = [
        "openssl", "req", "-config", INTERMEDIATE_CONFIG, "-new", "-sha256",
        "-key", key_path, "-out", csr_path, "-subj", subject,
    ]
    c, _ = _run(cmd2)
    cmds.append(c)

    ext_path = os.path.join(LEAF_DIR, "csr", f"{safe}.ext.cnf")
    if cert_type == "server":
        san_value = san.strip() if san.strip() else f"DNS:{common_name}"
        ext_content = (
            "basicConstraints = CA:FALSE\n"
            "nsCertType = server\n"
            "subjectKeyIdentifier = hash\n"
            "authorityKeyIdentifier = keyid,issuer:always\n"
            "keyUsage = critical, digitalSignature, keyEncipherment\n"
            "extendedKeyUsage = serverAuth\n"
            f"subjectAltName = {san_value}\n"
        )
    else:
        ext_content = (
            "basicConstraints = CA:FALSE\n"
            "nsCertType = client\n"
            "subjectKeyIdentifier = hash\n"
            "authorityKeyIdentifier = keyid,issuer\n"
            "keyUsage = critical, digitalSignature, keyEncipherment\n"
            "extendedKeyUsage = clientAuth\n"
        )
    with open(ext_path, "w") as f:
        f.write(ext_content)

    cmd3 = [
        "openssl", "ca", "-config", INTERMEDIATE_CONFIG,
        "-extfile", ext_path, "-days", str(days), "-notext", "-md", "sha256", "-batch",
        "-passin", "env:INTER_PASS",
        "-in", csr_path, "-out", cert_path,
    ]
    c, _ = _run(cmd3, passphrase_env={"INTER_PASS": intermediate_passphrase})
    cmds.append(c)
    os.chmod(cert_path, 0o444)

    return cmds, safe


def list_leaf_certs():
    """Parse intermediate-ca/index.txt pour lister les certificats emis et leur statut."""
    index_path = os.path.join(INTERMEDIATE_DIR, "index.txt")
    certs = []
    if not os.path.isfile(index_path):
        return certs

    with open(index_path) as f:
        for line in f:
            parts = line.rstrip("\n").split("\t")
            if len(parts) < 6:
                continue
            status, expiry, revdate, serial, _, subject = parts[:6]
            cn_match = re.search(r"/CN=([^/]+)", subject)
            cn = cn_match.group(1) if cn_match else subject
            certs.append({
                "serial": serial,
                "cn": cn,
                "subject": subject,
                "status": "Revoque" if status == "R" else "Valide",
                "status_code": status,
                "expiry": _parse_asn1_time(expiry),
                "revoked_at": _parse_asn1_time(revdate.split(",")[0]) if revdate else None,
                "safe_name": _safe_name(cn),
            })
    return certs


def _parse_asn1_time(value):
    """Convertit un timestamp ASN.1 OpenSSL (YYMMDDHHMMSSZ) en date lisible."""
    if not value:
        return None
    try:
        return datetime.strptime(value, "%y%m%d%H%M%SZ").strftime("%d/%m/%Y %H:%M UTC")
    except ValueError:
        return value


def revoke_cert(intermediate_passphrase, common_name):
    safe = _safe_name(common_name)
    cert_path = os.path.join(LEAF_DIR, "certs", f"{safe}.cert.pem")
    if not os.path.isfile(cert_path):
        raise PKIError(f"Certificat introuvable pour '{common_name}'.")

    cmd1 = ["openssl", "ca", "-config", INTERMEDIATE_CONFIG,
            "-passin", "env:INTER_PASS", "-revoke", cert_path]
    c1, _ = _run(cmd1, passphrase_env={"INTER_PASS": intermediate_passphrase})

    cmd2 = ["openssl", "ca", "-config", INTERMEDIATE_CONFIG,
            "-passin", "env:INTER_PASS", "-gencrl", "-out", CRL_PATH]
    c2, _ = _run(cmd2, passphrase_env={"INTER_PASS": intermediate_passphrase})

    return [c1, c2]


def generate_crl(intermediate_passphrase):
    cmd = ["openssl", "ca", "-config", INTERMEDIATE_CONFIG,
           "-passin", "env:INTER_PASS", "-gencrl", "-out", CRL_PATH]
    c, _ = _run(cmd, passphrase_env={"INTER_PASS": intermediate_passphrase})
    return c


def get_crl_text():
    if not os.path.isfile(CRL_PATH):
        return None
    result = subprocess.run(
        ["openssl", "crl", "-in", CRL_PATH, "-noout", "-text"],
        capture_output=True, text=True,
    )
    return result.stdout


def verify_chain(common_name):
    safe = _safe_name(common_name)
    cert_path = os.path.join(LEAF_DIR, "certs", f"{safe}.cert.pem")
    if not os.path.isfile(cert_path):
        raise PKIError(f"Certificat introuvable pour '{common_name}'.")
    if not os.path.isfile(CHAIN_CERT):
        raise PKIError("La chaine de confiance (ca-chain.cert.pem) n'existe pas encore.")

    cmd = ["openssl", "verify", "-CAfile", CHAIN_CERT, cert_path]
    if os.path.isfile(CRL_PATH):
        chain_with_crl = os.path.join(INTERMEDIATE_DIR, "certs", "ca-chain-with-crl.cert.pem")
        with open(chain_with_crl, "w") as out:
            out.write(open(CHAIN_CERT).read())
            out.write(open(CRL_PATH).read())
        cmd = ["openssl", "verify", "-crl_check", "-CAfile", chain_with_crl, cert_path]

    result = subprocess.run(cmd, capture_output=True, text=True)
    ok = result.returncode == 0 and "OK" in result.stdout
    return ok, " ".join(cmd), (result.stdout + result.stderr).strip()


def get_cert_text(common_name):
    safe = _safe_name(common_name)
    cert_path = os.path.join(LEAF_DIR, "certs", f"{safe}.cert.pem")
    if not os.path.isfile(cert_path):
        raise PKIError(f"Certificat introuvable pour '{common_name}'.")
    result = subprocess.run(
        ["openssl", "x509", "-in", cert_path, "-text", "-noout"],
        capture_output=True, text=True,
    )
    return result.stdout


def get_ca_cert_text(which):
    path = ROOT_CERT if which == "root" else INTERMEDIATE_CERT
    if not os.path.isfile(path):
        return None
    result = subprocess.run(
        ["openssl", "x509", "-in", path, "-text", "-noout"],
        capture_output=True, text=True,
    )
    return result.stdout


def reset_pki():
    """Supprime entierement le repertoire pki-data (Root CA, Intermediate CA,
    tous les certificats finaux et la CRL). Operation irreversible."""
    import shutil
    if os.path.isdir(PKI_ROOT):
        shutil.rmtree(PKI_ROOT)
    ensure_directories()
