import { describe, it, expect } from "vitest";
import { makeCellWithRegexSorter } from "./shared";
import { getPricingSorter } from "./ec2/columns";

function matches(cell: string | undefined, filter: string, isPrice = true) {
    const { filterFn } = makeCellWithRegexSorter<any>(
        "pricing",
        () => cell,
        isPrice,
    );
    return filterFn({ original: {} } as any, "cost-ondemand", filter);
}

describe("price column filter", () => {
    it.each([
        ["$70.0800 monthly", "<100", true],
        ["$140.1600 monthly", "<100", false],
        ["$70.1200 monthly", ">=70.12", true],
        ["$70.0800 monthly", ">=70.12", false],
        ["$1,226.4000 monthly", ">1000", true],
        ["€0.0960 hourly / vCPU", "<=0.1", true],
        ["$70.0800 monthly", " >50 && <80", true],
        [undefined, "<100", false],
        ["N/A", "<100", false],
        // An unfinished expression does not hide priced rows
        ["$70.0800 monthly", "<", true],
        // Anything else is still a text search
        ["$0.3600 hourly", "360", true],
        ["$0.3600 hourly", "hourly", true],
    ])("%s filtered by %s -> %s", (cell, filter, expected) => {
        expect(matches(cell, filter)).toBe(expected);
    });

    it("keeps text matching for non-price cells", () => {
        expect(matches("<5%", "<5%", false)).toBe(true);
        expect(matches(">20%", "<5%", false)).toBe(false);
    });
});

describe("EC2 pricing columns", () => {
    const row = {
        original: {
            pricing: {
                "us-east-1": {
                    linux: { ondemand: "0.096", pct_interrupt: "<5%" },
                },
            },
        },
    } as any;
    const column = (key: "ondemand" | "pct_interrupt", isPrice: boolean) =>
        getPricingSorter(
            "us-east-1",
            "instance",
            "monthly",
            "auto",
            (pricing) => pricing?.linux?.[key] as string | undefined,
            isPrice,
            { code: "USD", usdRate: 1, cnyRate: 1 },
        );

    it("compares the monthly price shown in the cell", () => {
        const { filterFn } = column("ondemand", true);
        expect(filterFn(row, "cost-ondemand", "<100")).toBe(true);
        expect(filterFn(row, "cost-ondemand", ">=100")).toBe(false);
    });

    it("still matches the interrupt frequency as text", () => {
        const { filterFn } = column("pct_interrupt", false);
        expect(filterFn(row, "spot-interrupt-rate", "<5%")).toBe(true);
    });
});
