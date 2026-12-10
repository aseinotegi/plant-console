"""The server is organized by domain, not by technical layer. These tests read the imports.

* The code that talks to a framework or to the network lives in adapter files
  (``http.py``, ``mqtt.py``, ``red.py``, ``db.py``, ``s7.py``); the rest is domain logic
  and imports no FastAPI, Starlette, httpx, paho, psycopg, snap7, uvicorn or sockets.
* A domain uses another one only through its package (``from ..planta import X``),
  never its inner modules; ``compartido`` imports no domain.
* Everything at the top of the package is ``app.py``, where the domains are assembled.
"""

import ast
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2] / "src" / "plant_console"
ADAPTADORES = {"http.py", "mqtt.py", "red.py", "db.py", "s7.py"}
PROHIBIDOS = {
    "fastapi",
    "starlette",
    "httpx",
    "paho",
    "psycopg",
    "psycopg2",
    "snap7",
    "uvicorn",
    "socket",
    "pydantic",
}
DOMINIOS = sorted(
    p.name for p in RAIZ.iterdir() if p.is_dir() and p.name != "__pycache__" and p.name != "compartido"
)


def ficheros():
    return sorted(RAIZ.rglob("*.py"))


def importa(ruta: Path) -> list[tuple[str, int]]:
    return importa_texto(ruta.read_text(encoding="utf-8"), ruta.relative_to(RAIZ).parent.parts)


def importa_texto(texto: str, paquete: tuple[str, ...]) -> list[tuple[str, int]]:
    """Each import as (absolute dotted name relative to the package, level 0 for external)."""
    out = []
    for nodo in ast.walk(ast.parse(texto)):
        if isinstance(nodo, ast.Import):
            out += [(a.name, 0) for a in nodo.names]
        elif isinstance(nodo, ast.ImportFrom):
            if nodo.level == 0:
                out.append((nodo.module or "", 0))
                continue
            base = paquete[: len(paquete) - (nodo.level - 1)]
            modulo = ".".join([*base, *(nodo.module.split(".") if nodo.module else [])])
            if nodo.module:
                out.append((modulo, 1))
            else:  # ``from .. import planta``: each name is a module of the package
                out += [(".".join([*base, a.name]), 1) for a in nodo.names]
    return out


def test_hay_dominios_y_solo_app_en_la_raiz():
    assert {"uns", "planta", "reglas", "escenario", "vision", "seguridad", "servicios", "escaparate"} <= set(
        DOMINIOS
    )
    raiz = {p.name for p in RAIZ.glob("*.py")}
    assert raiz == {"__init__.py", "app.py"}, raiz


def test_la_logica_de_dominio_no_importa_marcos_ni_red():
    infractores = []
    for ruta in ficheros():
        if ruta.name in ADAPTADORES or ruta.name == "app.py":
            continue
        for nombre, nivel in importa(ruta):
            if nivel == 0 and nombre.split(".")[0] in PROHIBIDOS:
                infractores.append(f"{ruta.relative_to(RAIZ)} importa {nombre}")
    assert not infractores, infractores


def test_un_dominio_no_entra_en_las_tripas_de_otro():
    infractores = []
    for ruta in ficheros():
        partes = ruta.relative_to(RAIZ).parts
        if len(partes) < 2:
            continue
        propio = partes[0]
        for nombre, nivel in importa(ruta):
            if nivel == 0:
                continue
            destino = nombre.split(".")
            if destino[0] == propio or destino[0] not in set(DOMINIOS) | {"compartido"}:
                continue
            if propio == "compartido":
                infractores.append(f"compartido/{ruta.name} importa el dominio {destino[0]}")
            elif destino[0] != "compartido" and len(destino) > 1:
                infractores.append(f"{ruta.relative_to(RAIZ)} importa {nombre}: usa el paquete {destino[0]}")
    assert not infractores, infractores


def test_la_prueba_ve_las_infracciones():
    fuera = importa_texto("import socket\nfrom fastapi import APIRouter\n", ("vision",))
    assert {n for n, nivel in fuera if nivel == 0} == {"socket", "fastapi"}
    dentro = importa_texto(
        "from ..planta.fotos import PHOTO_NAME\nfrom ..planta import crear_router\n", ("vision",)
    )
    assert ("planta.fotos", 1) in dentro and ("planta", 1) in dentro
