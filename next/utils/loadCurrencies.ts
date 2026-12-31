import symbols from "./currency_symbols.json";

type ForexData = {
    [currency: string]: {
        code: string;
        name: string;
        rate: number;
    };
};

export type CurrencyItem = {
    code: string;
    name: string;
    usdRate: number;
    cnyRate: number;
    currencySymbol: string;
};

async function fetchFloatRates(base: string): Promise<ForexData> {
    const res = await fetch(`https://www.floatrates.com/daily/${base}.json`);
    if (!res.ok) {
        throw new Error(`FloatRates returned ${res.status}`);
    }
    return (await res.json()) as ForexData;
}

// ECB reference rates, about 30 currencies. Only used when FloatRates is down.
async function fetchEcbRates(base: string): Promise<ForexData> {
    const res = await fetch(
        `https://allratestoday.com/api/compat/frankfurter/latest?base=${base.toUpperCase()}`,
    );
    if (!res.ok) {
        throw new Error(`AllRatesToday returned ${res.status}`);
    }
    const { rates } = (await res.json()) as { rates: Record<string, number> };
    const names = new Intl.DisplayNames("en", { type: "currency" });
    return Object.fromEntries(
        Object.entries(rates).map(([code, rate]) => [
            code.toLowerCase(),
            { code, name: names.of(code) ?? code, rate },
        ]),
    );
}

export async function fetchForexRates(base: string): Promise<ForexData> {
    try {
        return await fetchFloatRates(base);
    } catch (err) {
        console.warn(`FloatRates failed for ${base}, using ECB rates`, err);
        return fetchEcbRates(base);
    }
}

export default (async () => {
    // Get USD rates
    const forexUsdData = await fetchForexRates("usd");

    // Get CNY rates
    const forexCnyData = await fetchForexRates("cny");

    // Get the intersection and handel
    const intersectingKeys = new Set(Object.keys(forexUsdData)).intersection(
        new Set(Object.keys(forexCnyData)),
    );
    const newData: CurrencyItem[] = Array.from(intersectingKeys).map((key) => ({
        code: forexUsdData[key].code,
        name: forexUsdData[key].name,
        usdRate: forexUsdData[key].rate,
        cnyRate: forexCnyData[key].rate,
        currencySymbol:
            symbols[forexUsdData[key].code as keyof typeof symbols] || "",
    }));

    // Handle edgecases (CNY and USD)
    newData.push({
        code: "CNY",
        name: "Chinese Yuan",
        usdRate: forexUsdData.cny.rate,
        cnyRate: 1,
        currencySymbol: "¥",
    });
    newData.push({
        code: "USD",
        name: "United States Dollar",
        usdRate: 1,
        cnyRate: forexCnyData.usd.rate,
        currencySymbol: "$",
    });
    newData.sort((a, b) => a.name.trim().localeCompare(b.name.trim()));

    // Return the data
    return newData;
})();
