"""
app.py
------
Interface web Flask pour la gestion simplifiee de la PKI a trois niveaux.
Chaque action declenche les memes commandes OpenSSL que celles documentees
dans scripts/, via pki_manager.py. Les commandes executees sont affichees
a l'ecran pour garder la transparence pedagogique du projet.
"""
from flask import Flask, render_template, request, redirect, url_for, flash

import pki_manager as pki

app = Flask(__name__)
app.secret_key = "pki-demo-secret-key-change-en-production"


@app.context_processor
def inject_status():
    return {
        "nav_root_exists": pki.root_ca_exists(),
        "nav_intermediate_exists": pki.intermediate_ca_exists(),
    }


@app.route("/")
def dashboard():
    pki.ensure_directories()
    certs = pki.list_leaf_certs()
    return render_template(
        "dashboard.html",
        root_exists=pki.root_ca_exists(),
        intermediate_exists=pki.intermediate_ca_exists(),
        certs=certs,
        valid_count=sum(1 for c in certs if c["status_code"] != "R"),
        revoked_count=sum(1 for c in certs if c["status_code"] == "R"),
    )


@app.route("/root-ca/new", methods=["GET", "POST"])
def create_root_ca():
    if request.method == "POST":
        try:
            cmds = pki.create_root_ca(
                passphrase=request.form["passphrase"],
                common_name=request.form["common_name"],
                org=request.form["org"],
                country=request.form["country"],
                days=int(request.form.get("days", 3650)),
            )
            flash({"type": "success", "title": "Root CA creee avec succes.", "commands": cmds}, "result")
            return redirect(url_for("dashboard"))
        except pki.PKIError as e:
            flash({"type": "error", "title": str(e), "commands": [e.command] if e.command else [], "output": e.output}, "result")
    return render_template("create_root_ca.html")


@app.route("/intermediate-ca/new", methods=["GET", "POST"])
def create_intermediate_ca():
    if request.method == "POST":
        try:
            cmds = pki.create_intermediate_ca(
                root_passphrase=request.form["root_passphrase"],
                intermediate_passphrase=request.form["intermediate_passphrase"],
                common_name=request.form["common_name"],
                org=request.form["org"],
                country=request.form["country"],
                days=int(request.form.get("days", 1825)),
            )
            flash({"type": "success", "title": "Intermediate CA creee avec succes.", "commands": cmds}, "result")
            return redirect(url_for("dashboard"))
        except pki.PKIError as e:
            flash({"type": "error", "title": str(e), "commands": [e.command] if e.command else [], "output": e.output}, "result")
    return render_template("create_intermediate_ca.html")


@app.route("/leaf/new", methods=["GET", "POST"])
def issue_leaf_cert():
    if request.method == "POST":
        try:
            cmds, safe = pki.issue_leaf_cert(
                intermediate_passphrase=request.form["intermediate_passphrase"],
                cert_type=request.form["cert_type"],
                common_name=request.form["common_name"],
                org=request.form["org"],
                country=request.form["country"],
                san=request.form.get("san", ""),
                days=int(request.form.get("days", 365)),
            )
            flash({"type": "success", "title": "Certificat emis avec succes.", "commands": cmds}, "result")
            return redirect(url_for("dashboard"))
        except pki.PKIError as e:
            flash({"type": "error", "title": str(e), "commands": [e.command] if e.command else [], "output": e.output}, "result")
    return render_template("issue_leaf.html")


@app.route("/leaf/<cn>")
def cert_detail(cn):
    try:
        text = pki.get_cert_text(cn)
    except pki.PKIError as e:
        flash({"type": "error", "title": str(e)}, "result")
        return redirect(url_for("dashboard"))
    ok, cmd, output = pki.verify_chain(cn)
    return render_template("cert_detail.html", cn=cn, cert_text=text, verify_ok=ok, verify_cmd=cmd, verify_output=output)


@app.route("/leaf/<cn>/revoke", methods=["GET", "POST"])
def revoke(cn):
    if request.method == "POST":
        try:
            cmds = pki.revoke_cert(request.form["intermediate_passphrase"], cn)
            flash({"type": "success", "title": f"Certificat de '{cn}' revoque et CRL mise a jour.", "commands": cmds}, "result")
            return redirect(url_for("dashboard"))
        except pki.PKIError as e:
            flash({"type": "error", "title": str(e), "commands": [e.command] if e.command else [], "output": e.output}, "result")
    return render_template("revoke.html", cn=cn)


@app.route("/crl")
def crl_view():
    text = pki.get_crl_text()
    return render_template("crl.html", crl_text=text)


@app.route("/crl/refresh", methods=["POST"])
def crl_refresh():
    try:
        cmd = pki.generate_crl(request.form["intermediate_passphrase"])
        flash({"type": "success", "title": "CRL regeneree.", "commands": [cmd]}, "result")
    except pki.PKIError as e:
        flash({"type": "error", "title": str(e), "commands": [e.command] if e.command else [], "output": e.output}, "result")
    return redirect(url_for("crl_view"))


@app.route("/ca/<which>")
def ca_detail(which):
    if which not in ("root", "intermediate"):
        return redirect(url_for("dashboard"))
    text = pki.get_ca_cert_text(which)
    return render_template("ca_detail.html", which=which, cert_text=text)


@app.route("/reset", methods=["GET", "POST"])
def reset_pki():
    if request.method == "POST":
        if request.form.get("confirm") == "RESET":
            pki.reset_pki()
            flash({"type": "success", "title": "PKI reinitialisee : Root CA, Intermediate CA et tous les certificats ont ete supprimes."}, "result")
            return redirect(url_for("dashboard"))
        else:
            flash({"type": "error", "title": "Confirmation incorrecte. Tape exactement RESET pour confirmer."}, "result")
    return render_template("reset.html")


if __name__ == "__main__":
    pki.ensure_directories()
    app.run(host="0.0.0.0", port=5000, debug=True)
