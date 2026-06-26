import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.patches import FancyArrowPatch

fig, ax = plt.subplots(figsize=(9.5, 6.5), dpi=200)
ax.set_xlim(0, 10)
ax.set_ylim(0, 11)
ax.axis("off")

GOLD = "#B8893E"
GOLD_BG = "#FBF3E5"
SLATE = "#2B3445"
SLATE_BG = "#EEF1F6"
GREEN = "#3D8C6C"
GREEN_BG = "#E9F5EF"
MUTED = "#6B7280"

def box(x, y, w, h, title, subtitle, lines, edge, face, title_color):
    rect = patches.FancyBboxPatch((x, y), w, h,
                                   boxstyle="round,pad=0.02,rounding_size=0.12",
                                   linewidth=1.8, edgecolor=edge, facecolor=face)
    ax.add_patch(rect)
    ax.text(x + w/2, y + h - 0.42, title, ha="center", va="center",
            fontsize=13, fontweight="bold", color=title_color, family="DejaVu Sans")
    ax.text(x + w/2, y + h - 0.78, subtitle, ha="center", va="center",
            fontsize=9, color=MUTED, family="DejaVu Sans", style="italic")
    ty = y + h - 1.25
    for line in lines:
        ax.text(x + w/2, ty, line, ha="center", va="center",
                fontsize=8.7, color=SLATE, family="monospace")
        ty -= 0.34

def arrow(x1, y1, x2, y2, label):
    a = FancyArrowPatch((x1, y1), (x2, y2), arrowstyle="-|>", mutation_scale=18,
                         linewidth=1.6, color=SLATE)
    ax.add_patch(a)
    ax.text((x1+x2)/2 + 0.55, (y1+y2)/2, label, fontsize=8, color=MUTED,
            family="DejaVu Sans", ha="left", va="center")

# Root CA (niveau 1)
box(3.4, 8.6, 3.2, 2.1, "ROOT CA", "Niveau 1 — Racine auto-signee",
    ["RSA 4096 / SHA-256", "Validite : 10 ans", "Cle hors-ligne (AES-256)"],
    GOLD, GOLD_BG, "#7A5418")

arrow(5.0, 8.6, 5.0, 7.55, "signe")

# Intermediate CA (niveau 2)
box(3.4, 5.45, 3.2, 2.1, "INTERMEDIATE CA", "Niveau 2 — Autorite operationnelle",
    ["RSA 4096 / SHA-256", "Validite : 5 ans", "CA:TRUE, pathlen:0"],
    SLATE, SLATE_BG, SLATE)

arrow(5.0, 5.45, 5.0, 4.4, "signe")

# Leaf level (niveau 3) - 3 boxes
box(0.5, 2.3, 2.9, 2.1, "LEAF — SERVEUR", "Niveau 3 — Certificat final",
    ["RSA 2048 / SHA-256", "Validite : 1 an", "extendedKeyUsage:", "serverAuth + SAN"],
    GREEN, GREEN_BG, "#1F5B41")

box(3.6, 2.3, 2.9, 2.1, "LEAF — CLIENT", "Niveau 3 — Certificat final",
    ["RSA 2048 / SHA-256", "Validite : 1 an", "extendedKeyUsage:", "clientAuth"],
    GREEN, GREEN_BG, "#1F5B41")

box(6.7, 2.3, 2.9, 2.1, "LEAF — REVOQUE", "Suivi via CRL",
    ["Statut : revoked", "Numero de serie loggue", "dans index.txt"],
    "#B23A32", "#FBEAE8", "#8C2A23")

ax.annotate("", xy=(2.0, 4.4), xytext=(4.5, 5.45),
            arrowprops=dict(arrowstyle="-|>", color=SLATE, lw=1.6))
ax.annotate("", xy=(5.0, 4.4), xytext=(5.0, 5.45),
            arrowprops=dict(arrowstyle="-|>", color=SLATE, lw=1.6))
ax.annotate("", xy=(8.1, 4.4), xytext=(5.5, 5.45),
            arrowprops=dict(arrowstyle="-|>", color=SLATE, lw=1.6))

ax.text(5.0, 1.65, "Chaine de confiance verifiee par : openssl verify -CAfile ca-chain.cert.pem",
        ha="center", fontsize=8.8, color=MUTED, family="monospace")
ax.text(5.0, 1.25, "Revocation publiee par : Intermediate CA -> intermediate.crl.pem (CRL)",
        ha="center", fontsize=8.8, color=MUTED, family="monospace")

ax.text(5.0, 10.85, "Architecture de la PKI a trois niveaux", ha="center",
        fontsize=15.5, fontweight="bold", color=SLATE, family="DejaVu Sans")

plt.tight_layout()
plt.savefig("/home/claude/pki-three-level/docs/screenshots/architecture.png",
            bbox_inches="tight", facecolor="white")
print("saved")
