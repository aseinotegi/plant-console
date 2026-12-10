"""The console's configuration: environment only."""

from __future__ import annotations

import os

from .red import DEFAULT_TRUSTED_PROXIES, parse_networks, truthy

MAX_IMAGE_BYTES = 8 * 1024 * 1024  # an uploaded image, before base64


class Settings:
    def __init__(self, env: dict[str, str] | None = None) -> None:
        env = os.environ if env is None else env
        self.mqtt_host = env.get("MQTT_HOST", "localhost")
        self.mqtt_port = int(env.get("MQTT_PORT", "1883"))
        self.mqtt_username = env.get("MQTT_USERNAME") or None
        self.mqtt_password = env.get("MQTT_PASSWORD") or None
        self.site = env.get("SITE", "planta1")
        self.robot_url = env.get("ROBOT_URL", "http://localhost:8081").rstrip("/")
        self.grafana_url = env.get("GRAFANA_URL", "")
        self.web_dir = env.get("WEB_DIR", "")
        self.services_file = env.get("SERVICES_FILE", "")
        # Showroom: open to anyone. Read-only rules, no probes, rationed buttons.
        self.showroom = truthy(env.get("SHOWROOM"))
        on = self.showroom
        self.disturb_cooldown_s = float(env.get("DISTURB_COOLDOWN_S", "180" if on else "0"))
        self.disturb_per_visitor = int(env.get("DISTURB_PER_VISITOR_HOUR", "3" if on else "0"))
        self.trials_per_visitor = int(env.get("TRIALS_PER_VISITOR_HOUR", "6" if on else "0"))
        self.trials_per_hour = int(env.get("TRIALS_PER_HOUR", "60" if on else "0"))
        self.trials_per_day = int(env.get("TRIALS_PER_DAY", "300" if on else "0"))
        self.trials_at_once = int(env.get("TRIALS_AT_ONCE", "1" if on else "0"))
        self.trial_cache_s = float(env.get("TRIAL_CACHE_S", "21600" if on else "0"))
        self.uploads = truthy(env.get("UPLOADS", "false" if on else "true"))
        self.max_sockets = int(env.get("MAX_SOCKETS", "200"))
        self.sockets_per_visitor = int(env.get("MAX_SOCKETS_PER_VISITOR", "20" if on else "0"))
        self.uploads_at_once = int(env.get("UPLOADS_AT_ONCE", "2" if on else "0"))
        self.trusted_proxies = parse_networks(env.get("TRUSTED_PROXIES", DEFAULT_TRUSTED_PROXIES))
        s = self.site
        default_streams = ",".join(
            [
                f"{s}/robots/+/posicion",
                f"{s}/simulacion/escenario",
                f"{s}/exterior/pt-104/presion",
                f"{s}/exterior/ft-104/caudal",
                f"{s}/exterior/tt-104/temperatura",
                f"{s}/tanques/lt-101/nivel",
                f"{s}/tanques/p-104/corriente",
                "$SYS/#",
            ]
        )
        self.streams = tuple(p for p in env.get("STREAM_TOPICS", default_streams).split(",") if p)

    @property
    def rules_topic(self) -> str:
        return f"{self.site}/servicios/rules/config"

    @property
    def disturb_topic(self) -> str:
        return f"{self.site}/simulacion/perturbacion"

    @property
    def vision_trial_topic(self) -> str:
        return f"{self.site}/ensayos/vision"
