"""The MQTT adapter: subscribes the site and feeds ``Live``."""

from __future__ import annotations

import logging

from ..compartido.vivo import Live

log = logging.getLogger("live")


def connect(
    live: Live,
    host: str,
    port: int,
    site: str,
    username: str | None = None,
    password: str | None = None,
    client_id: str = "plant-console",
):
    """Subscribes ``<site>/#`` (and the broker's ``$SYS`` statistics) and feeds ``live``.
    Returns the client, already looping. Its user can only read, plus the rule,
    disturbance and isolated vision-trial requests (see the broker's ACL)."""
    import paho.mqtt.client as mqtt

    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=client_id)
    if username:
        client.username_pw_set(username, password)

    def on_connect(client, userdata, flags, reason_code, properties) -> None:
        live.connected = not reason_code.is_failure
        if live.connected:
            log.info("connected to %s:%d, subscribing %s/#", host, port, site)
            client.subscribe([(f"{site}/#", 0), ("$SYS/broker/#", 0)])

    def on_disconnect(client, userdata, flags, reason_code, properties) -> None:
        live.connected = False
        log.warning("disconnected from the broker (%s), retrying", reason_code)

    client.on_connect = on_connect
    client.on_disconnect = on_disconnect
    client.on_message = lambda c, u, msg: live.add(msg.topic, msg.payload, bool(msg.retain))
    client.reconnect_delay_set(1, 15)
    client.connect_async(host, port)
    client.loop_start()
    return client
