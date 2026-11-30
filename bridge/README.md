# P1-brug op de Raspberry Pi

De HomeWizard P1-meter is alleen bereikbaar in je eigen wifi. De app draait op
Vercel (op het internet) en kan je meter dus niet zelf uitlezen. Deze brug
draait op je Raspberry Pi: ze leest de meter elke 30 seconden uit en stuurt de
meting beveiligd naar de app.

```
P1-meter  --(wifi thuis)-->  Raspberry Pi  --(internet, https)-->  App op Vercel
```

Je hebt alleen Python 3 nodig; dat staat standaard op Raspberry Pi OS.

## 1. Lokale API aanzetten in HomeWizard

Open de **HomeWizard Energy**-app → *Instellingen* → *Meters* → je P1-meter →
zet **Lokale API** aan. Noteer het IP-adres van de meter (staat bij de
meterinformatie, of in je router), bv. `192.168.1.50`.

Test op de Pi:

```bash
curl http://192.168.1.50/api/v1/data
```

Je ziet dan iets als `{"active_power_w": 431, "total_power_import_kwh": 1234.5, ...}`.

Tip: geef de meter in je router een vast IP-adres, anders kan het veranderen.

## 2. Geheime sleutel maken

Maak een willekeurige sleutel (op de Pi of je Mac):

```bash
openssl rand -hex 32
```

Zet die waarde in Vercel als omgevingsvariabele `P1_BRIDGE_TOKEN` en deploy
opnieuw. Dezelfde waarde gebruik je hieronder op de Pi.

## 3. Brug installeren

Kopieer `p1_bridge.py` en `p1-bridge.service` naar de Pi (bv. met `scp`), en dan
op de Pi:

```bash
sudo mkdir -p /opt/p1-bridge
sudo cp p1_bridge.py /opt/p1-bridge/
sudo cp p1-bridge.service /etc/systemd/system/

# Instellingen (alleen leesbaar voor root, want de sleutel is geheim)
sudo tee /etc/p1-bridge.env > /dev/null <<'CONF'
HOMEWIZARD_HOST=192.168.1.50
APP_URL=https://JOUW-APP.vercel.app
P1_BRIDGE_TOKEN=plak-hier-je-sleutel
INTERVAL_SECONDS=30
CONF
sudo chmod 600 /etc/p1-bridge.env
```

Eerst één keer proberen:

```bash
sudo bash -c 'set -a; . /etc/p1-bridge.env; python3 /opt/p1-bridge/p1_bridge.py --once'
```

Zie je `Verzonden: ... W`, zet de brug dan aan zodat ze altijd draait, ook na
een herstart:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now p1-bridge
```

## Nakijken en problemen

| Wat | Commando |
| --- | --- |
| Draait de brug? | `systemctl status p1-bridge` |
| Laatste meldingen | `journalctl -u p1-bridge -n 50` |
| Herstarten na een wijziging | `sudo systemctl restart p1-bridge` |
| Stoppen | `sudo systemctl disable --now p1-bridge` |

- **HTTP 401**: `P1_BRIDGE_TOKEN` op de Pi en in Vercel zijn niet gelijk (of je
  deployde niet opnieuw na het instellen).
- **Mislukt: timed out** bij de meter: klopt `HOMEWIZARD_HOST`, staat de Lokale
  API aan?

## Waarom om de 30 seconden?

Elke meting is één oproep naar Vercel en een paar opdrachten in de databank. Om
de 30 seconden blijft dat ruim binnen de gratis limieten van Vercel en Upstash.
Sneller kan (`INTERVAL_SECONDS=10`), maar kost meer.
