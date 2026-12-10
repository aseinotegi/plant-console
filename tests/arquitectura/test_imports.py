"""The server is organized by domain, not by technical layer. These tests read the imports.

* The code that talks to a framework or to the network lives in adapter files
  (``http.py``, ``mqtt.py``, ``red.py``, ``db.py``, ``s7.py``); the rest is domain logic
  and imports no FastAPI, Starlette, httpx, paho, psycopg, snap7, uvicorn or sockets.
* A domain uses another one only through its package (``from ..planta import X`` or
  ``from plant_console.planta import X``), never its inner modules; ``compartido`` imports no domain.
* Everything at the top of the package is ``app.py``, where the domains are assembled.

Each rule is a function over a source tree, so the negative tests can build a tree with
one violation per rule and check that the rule sees it.
"""

import ast
from pathlib import Path

PAQUETE = "plant_console"
RAIZ = Path(__file__).resolve().parents[2] / "src" / PAQUETE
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


def dominios(raiz: Path) -> set[str]:
    return {p.name for p in raiz.iterdir() if p.is_dir() and p.name != "__pycache__"} - {"compartido"}


def importa_texto(texto: str, paquete: tuple[str, ...]) -> list[tuple[str, bool]]:
    """Each import as (dotted name, internal). Internal ones, relative or written as
    ``plant_console.x``, come relative to the package root: ``planta.fotos``."""
    out: list[tuple[str, bool]] = []

    def interno(nombre: str) -> tuple[str, bool]:
        return (nombre, True)

    for nodo in ast.walk(ast.parse(texto)):
        if isinstance(nodo, ast.Import):
            for a in nodo.names:
                if a.name == PAQUETE or a.name.startswith(PAQUETE + "."):
                    out.append(interno(a.name.removeprefix(PAQUETE).lstrip(".")))
                else:
                    out.append((a.name, False))
        elif isinstance(nodo, ast.ImportFrom):
            modulo = nodo.module or ""
            if nodo.level == 0:
                if modulo == PAQUETE or modulo.startswith(PAQUETE + "."):
                    base: tuple[str, ...] = ()
                    resto = modulo.removeprefix(PAQUETE).lstrip(".")
                else:
                    out.append((modulo, False))
                    continue
            else:
                base = paquete[: len(paquete) - (nodo.level - 1)]
                resto = modulo
            nombre = ".".join([*base, *([resto] if resto else [])])
            if resto:
                out.append(interno(nombre))
            else:  # ``from .. import planta``: each name is a module of the package
                out += [interno(".".join([*base, a.name])) for a in nodo.names]
    return out


def importa(ruta: Path, raiz: Path) -> list[tuple[str, bool]]:
    return importa_texto(ruta.read_text(encoding="utf-8"), ruta.relative_to(raiz).parent.parts)


def ficheros(raiz: Path) -> list[Path]:
    return sorted(raiz.rglob("*.py"))


def regla_raiz(raiz: Path) -> list[str]:
    sueltos = {p.name for p in raiz.glob("*.py")}
    return [f"{n} en la raíz" for n in sorted(sueltos - {"__init__.py", "app.py"})]


def regla_marcos(raiz: Path) -> list[str]:
    fallos = []
    for ruta in ficheros(raiz):
        if ruta.name in ADAPTADORES or ruta.name == "app.py":
            continue
        for nombre, interno in importa(ruta, raiz):
            if not interno and nombre.split(".")[0] in PROHIBIDOS:
                fallos.append(f"{ruta.relative_to(raiz)} importa {nombre}")
    return fallos


def regla_fronteras(raiz: Path) -> list[str]:
    fallos = []
    doms = dominios(raiz)
    for ruta in ficheros(raiz):
        partes = ruta.relative_to(raiz).parts
        if len(partes) < 2:
            continue
        propio = partes[0]
        for nombre, interno in importa(ruta, raiz):
            destino = nombre.split(".")
            if not interno or destino[0] == propio or destino[0] not in doms | {"compartido"}:
                continue
            if propio == "compartido":
                fallos.append(f"compartido/{ruta.name} importa el dominio {destino[0]}")
            elif destino[0] != "compartido" and len(destino) > 1:
                fallos.append(f"{ruta.relative_to(raiz)} importa {nombre}: usa el paquete {destino[0]}")
    return fallos


def test_hay_dominios_esperados():
    esperados = {"uns", "planta", "reglas", "escenario", "vision", "seguridad", "servicios", "escaparate"}
    assert esperados <= dominios(RAIZ)


def test_solo_app_en_la_raiz():
    assert regla_raiz(RAIZ) == []


def test_la_logica_de_dominio_no_importa_marcos_ni_red():
    assert regla_marcos(RAIZ) == []


def test_un_dominio_no_entra_en_las_tripas_de_otro():
    assert regla_fronteras(RAIZ) == []


def arbol(tmp_path: Path, ficheros_: dict[str, str]) -> Path:
    raiz = tmp_path / PAQUETE
    for nombre, texto in ficheros_.items():
        destino = raiz / nombre
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_text(texto)
    return raiz


def test_cada_regla_ve_su_infraccion(tmp_path):
    raiz = arbol(
        tmp_path,
        {
            "app.py": "",
            "uns/__init__.py": "",
            "suelto.py": "",  # un fichero suelto en la raíz
            "planta/logica.py": "from fastapi import APIRouter\n",  # un marco en lógica
            "planta/fotos.py": "import socket\n",
            "planta/http.py": "from fastapi import APIRouter\n",  # un adaptador puede
            "vision/a.py": "from ..planta.fotos import X\n",  # tripas, relativo
            "vision/b.py": "from plant_console.planta.fotos import X\n",  # tripas, absoluto
            "vision/c.py": "import plant_console.planta.fotos\n",  # tripas, import simple
            "vision/d.py": "from ..planta import X\nfrom plant_console.planta import Y\n",  # permitido
            "compartido/e.py": "from ..planta import X\n",  # compartido importa un dominio
            "compartido/f.py": "from plant_console.uns import X\n",  # ídem, absoluto
        },
    )
    assert regla_raiz(raiz) == ["suelto.py en la raíz"]
    assert sorted(regla_marcos(raiz)) == [
        "planta/fotos.py importa socket",
        "planta/logica.py importa fastapi",
    ]
    assert sorted(regla_fronteras(raiz)) == [
        "compartido/e.py importa el dominio planta",
        "compartido/f.py importa el dominio uns",
        "vision/a.py importa planta.fotos: usa el paquete planta",
        "vision/b.py importa planta.fotos: usa el paquete planta",
        "vision/c.py importa planta.fotos: usa el paquete planta",
    ]


def test_un_arbol_limpio_no_da_infracciones(tmp_path):
    raiz = arbol(
        tmp_path,
        {
            "app.py": "import uvicorn\n",
            "planta/__init__.py": "",
            "planta/http.py": "from fastapi import APIRouter\nfrom ..compartido.x import Y\n",
            "vision/http.py": "from ..planta import X\n",
            "compartido/x.py": "import json\n",
        },
    )
    assert regla_raiz(raiz) == regla_marcos(raiz) == regla_fronteras(raiz) == []
