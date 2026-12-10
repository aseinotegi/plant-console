"""What an uploaded image must be to reach the inspector. Pure."""

from __future__ import annotations

from ..compartido.ajustes import MAX_IMAGE_BYTES

IMAGE_MIME = {"image/jpeg", "image/png"}


class ImagenNoValida(Exception):
    def __init__(self, status: int, detail: str) -> None:
        super().__init__(detail)
        self.status = status
        self.detail = detail


def validar_imagen(image: bytes, mime: str) -> None:
    if len(image) > MAX_IMAGE_BYTES:
        raise ImagenNoValida(413, "la imagen supera el límite de 8 MiB")
    if mime not in IMAGE_MIME:
        raise ImagenNoValida(415, "solo se admiten imágenes JPEG o PNG")
    if mime == "image/jpeg" and not image.startswith(b"\xff\xd8"):
        raise ImagenNoValida(400, "el contenido no es una imagen JPEG")
    if mime == "image/png" and not image.startswith(b"\x89PNG\r\n\x1a\n"):
        raise ImagenNoValida(400, "el contenido no es una imagen PNG")
