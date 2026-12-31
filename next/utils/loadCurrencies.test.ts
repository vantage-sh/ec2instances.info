import { afterEach, expect, test, vi } from "vitest";

const floatRates = {
    usd: {
        eur: { code: "EUR", name: "Euro", rate: 0.8 },
        cny: { code: "CNY", name: "Chinese Yuan", rate: 7 },
    },
    cny: {
        eur: { code: "EUR", name: "Euro", rate: 0.12 },
        usd: { code: "USD", name: "U.S. Dollar", rate: 0.14 },
    },
};
const ecbRates = {
    USD: { EUR: 0.9, CNY: 6.5 },
    CNY: { EUR: 0.13, USD: 0.15 },
};

function mockFetch(floatRatesUp: boolean) {
    const fetchMock = vi.fn(async (input: string) => {
        const url = new URL(input);
        if (url.hostname === "www.floatrates.com") {
            if (!floatRatesUp) return new Response("", { status: 503 });
            const base = url.pathname.slice(7, 10) as keyof typeof floatRates;
            return Response.json(floatRates[base]);
        }
        const base = url.searchParams.get("base") as keyof typeof ecbRates;
        return Response.json({ rates: ecbRates[base] });
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    return fetchMock;
}

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.resetModules();
});

test("uses FloatRates when it is available", async () => {
    const fetchMock = mockFetch(true);
    const currencies = await (await import("./loadCurrencies")).default;
    expect(currencies.find((c) => c.code === "EUR")).toEqual({
        code: "EUR",
        name: "Euro",
        usdRate: 0.8,
        cnyRate: 0.12,
        currencySymbol: "€",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
});

test("falls back to ECB rates when FloatRates is down", async () => {
    mockFetch(false);
    const currencies = await (await import("./loadCurrencies")).default;
    expect(currencies.map((c) => [c.code, c.usdRate, c.cnyRate])).toEqual([
        ["CNY", 6.5, 1],
        ["EUR", 0.9, 0.13],
        ["USD", 1, 0.15],
    ]);
});
