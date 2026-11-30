#!/usr/bin/env python3
"""
P1-brug voor de Raspberry Pi.

Leest elke paar seconden de HomeWizard P1-meter uit in je eigen netwerk en
stuurt de meting naar de Home assistent-app op Vercel. Gebruikt alleen de
standaardbibliotheek van Python 3: je hoeft niets te installeren.

Instellingen via omgevingsvariabelen (zie bridge/README.md):
  HOMEWIZARD_HOST   IP-adres of naam van de P1-meter, bv. 192.168.1.50
  APP_URL           Adres van de app, bv. https://jouw-app.vercel.app
  P1_BRIDGE_TOKEN   Zelfde geheime sleutel als in Vercel
  INTERVAL_SECONDS  Om de hoeveel seconden (standaard 30)
"""

import json
import os
import sys
import time
import urllib.error
import urllib.request


def env(name, default=None):
    value = os.environ.get(name, default)
    if value is None or value == "":
        sys.exit(f"Omgevingsvariabele {name} ontbreekt. Zie bridge/README.md.")
    return value


def read_meter(host):
    """Vraagt de huidige meting op bij de P1-meter (lokale API v1)."""
    with urllib.request.urlopen(f"http://{host}/api/v1/data", timeout=5) as response:
        return json.load(response)


def send(app_url, token, data):
    """Stuurt de meting naar de app. Geeft de HTTP-status terug."""
    body = json.dumps({"measuredAt": int(time.time() * 1000), "data": data}).encode()
    request = urllib.request.Request(
        f"{app_url.rstrip('/')}/api/p1",
        data=body,
        method="POST",
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {token}"},
    )
    with urllib.request.urlopen(request, timeout=10) as response:
        return response.status


def main():
    host = env("HOMEWIZARD_HOST")
    app_url = env("APP_URL")
    token = env("P1_BRIDGE_TOKEN")
    interval = max(5, int(env("INTERVAL_SECONDS", "30")))
    once = "--once" in sys.argv

    print(f"P1-brug gestart: {host} -> {app_url} (elke {interval} s)", flush=True)
    while True:
        try:
            data = read_meter(host)
            send(app_url, token, data)
            print(f"Verzonden: {data.get('active_power_w')} W", flush=True)
        except urllib.error.HTTPError as err:
            detail = err.read().decode(errors="replace")[:200]
            print(f"App weigerde de meting (HTTP {err.code}): {detail}", flush=True)
            if err.code == 401:
                print("Klopt P1_BRIDGE_TOKEN met de waarde in Vercel?", flush=True)
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as err:
            print(f"Mislukt: {err}", flush=True)
        if once:
            return
        time.sleep(interval)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
