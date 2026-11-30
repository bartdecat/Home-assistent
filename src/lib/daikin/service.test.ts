import { describe, expect, it } from "vitest";
import { createMemoryStore } from "@/lib/storage/memory-store";
import { gatewayDevices } from "./__fixtures__/gateway-devices";
import { DAIKIN_TOKEN_URL } from "./oauth";
import { CACHE_MS, createDaikinService, TOKENS_KEY } from "./service";

type Call = { url: string; method: string; body?: string; auth?: string };

/** Een nep-Daikin: houdt bij wat er gevraagd werd en geeft vaste antwoorden. */
function setup(initial: { status?: number } = {}) {
  const options = { ...initial };
  const calls: Call[] = [];
  let tokenCount = 0;
  let clock = 1_000_000;
  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({ url, method: init?.method ?? "GET", body: init?.body?.toString(), auth: headers.Authorization });
    if (url === DAIKIN_TOKEN_URL) {
      tokenCount++;
      return Response.json({ access_token: `at${tokenCount}`, refresh_token: `rt${tokenCount}`, expires_in: 3600 });
    }
    if (options.status) return new Response("nee", { status: options.status });
    if (init?.method === "PATCH") return new Response(null, { status: 204 });
    return Response.json(gatewayDevices);
  }) as typeof fetch;

  const store = createMemoryStore(new Map());
  const service = createDaikinService({
    store,
    secret: "geheim",
    config: { clientId: "cid", clientSecret: "cs", redirectUri: "https://app/cb" },
    fetchFn,
    now: () => clock,
  });
  return {
    options,
    calls,
    store,
    service,
    tick: (ms: number) => {
      clock += ms;
    },
  };
}

describe("Daikin-dienst", () => {
  it("koppelt en bewaart de sleutels versleuteld", async () => {
    const { service, store, calls } = setup();
    expect(await service.isConnected()).toBe(false);
    await service.connect("code123");
    expect(await service.isConnected()).toBe(true);
    expect(calls[0].body).toContain("grant_type=authorization_code");
    expect(calls[0].body).toContain("code=code123");
    const raw = JSON.stringify(await store.get(TOKENS_KEY));
    expect(raw).not.toContain("at1");
    expect(raw).not.toContain("rt1");
  });

  it("haalt toestellen op en gebruikt 10 minuten de bewaarde kopie", async () => {
    const { service, calls, tick } = setup();
    await service.connect("c");
    const first = await service.getUnits();
    expect(first.units.map((u) => u.name)).toEqual(["Living", "Warmtepomp"]);
    tick(CACHE_MS - 1);
    await service.getUnits();
    expect(calls.filter((c) => c.url.endsWith("/v1/gateway-devices"))).toHaveLength(1);
    tick(2);
    await service.getUnits();
    expect(calls.filter((c) => c.url.endsWith("/v1/gateway-devices"))).toHaveLength(2);
  });

  it("vernieuwen kan ten vroegste na een minuut", async () => {
    const { service, calls, tick } = setup();
    await service.connect("c");
    await service.getUnits();
    await service.getUnits({ force: true });
    tick(61_000);
    await service.getUnits({ force: true });
    expect(calls.filter((c) => c.url.endsWith("/v1/gateway-devices"))).toHaveLength(2);
  });

  it("vraagt een nieuwe sleutel als de oude bijna verlopen is", async () => {
    const { service, calls, tick } = setup();
    await service.connect("c");
    tick(3_600_000);
    await service.getUnits();
    const refresh = calls.find((c) => c.body?.includes("grant_type=refresh_token"));
    expect(refresh?.body).toContain("refresh_token=rt1");
    expect(calls.at(-1)?.auth).toBe("Bearer at2");
  });

  it("stuurt een opdracht en past de kopie aan zonder alles opnieuw op te halen", async () => {
    const { service, calls } = setup();
    await service.connect("c");
    await service.getUnits();
    expect(await service.sendAction("gw-1", "climateControl", { type: "setpoint", value: 22 })).toEqual({});
    const patch = calls.find((c) => c.method === "PATCH");
    expect(patch?.url).toBe(
      "https://api.onecta.daikineurope.com/v1/gateway-devices/gw-1/management-points/climateControl/characteristics/temperatureControl",
    );
    expect(JSON.parse(patch!.body!)).toEqual({ value: 22, path: "/operationModes/heating/setpoints/roomTemperature" });
    const { units } = await service.getUnits();
    expect(units[0].setpoint?.value).toBe(22);
    expect(calls.filter((c) => c.url.endsWith("/v1/gateway-devices"))).toHaveLength(1);
  });

  it("toont de laatst bekende toestand met een melding als Daikin weigert", async () => {
    const { service, tick, options } = setup();
    await service.connect("c");
    await service.getUnits();
    tick(CACHE_MS + 1);
    options.status = 429;
    const result = await service.getUnits();
    expect(result.error).toMatch(/limiet/);
    expect(result.units).toHaveLength(2);
    expect(result.fetchedAt).toBe(1_000_000);
  });

  it("geeft een duidelijke fout bij 429", async () => {
    const { service } = setup({ status: 429 });
    await service.connect("c");
    const result = await service.getUnits();
    expect(result.units).toEqual([]);
    expect(result.error).toMatch(/limiet/);
  });

  it("weigert een opdracht voor een onbekend toestel", async () => {
    const { service } = setup();
    await service.connect("c");
    await service.getUnits();
    expect((await service.sendAction("gw-x", "climateControl", { type: "power", on: true })).error).toBeTruthy();
  });

  it("ontkoppelen wist sleutels en kopie", async () => {
    const { service } = setup();
    await service.connect("c");
    await service.disconnect();
    expect(await service.isConnected()).toBe(false);
  });
});
