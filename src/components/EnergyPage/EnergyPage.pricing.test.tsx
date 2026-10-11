import { describe, expect, it, vi } from "vitest";
import { EnergyPage } from "./EnergyPage";
import { render, flush } from "../../testing/render";
import type { FleetEnergy, Settings, EnergyHistory } from "../../api/types";
import { formatMoney } from "./energyStats";

vi.mock("../../api/client", () => ({
  fetchFleetEnergy: vi.fn(), fetchEnergyHistory: vi.fn(), clearFleetEnergy: vi.fn(),
  fetchMonthlyEnergy: vi.fn().mockResolvedValue({ months: [], generatedAt: 0 }),
  clearMonthlyEnergy: vi.fn(),
  fetchRestartAvailable: vi.fn().mockResolvedValue({ available: false }), restartServer: vi.fn(),
}));
import { fetchFleetEnergy, fetchEnergyHistory } from "../../api/client";

describe("production pricing on the upstream energy page", () => {
  it("uses saved comparison rates and shows savings even before hourly history is populated", async () => {
    vi.mocked(fetchEnergyHistory).mockResolvedValue({ hourly: [], nodeIds: [], generatedAt: Date.now() } as unknown as EnergyHistory);
    vi.mocked(fetchFleetEnergy).mockResolvedValue({ membershipChanged: false, accounting24h: {
      energyKwh: 10, coverageMs: 3600000, promptTokens: 2000000, cachedTokens: 1000000, outputTokens: 500000,
    } } as FleetEnergy);
    const settings = { energyPricing: { currency: "USD", electricityPerKwh: 0.3,
      inputPerMillion: 2, cachedInputPerMillion: 0.2, outputPerMillion: 8 } } as Settings;
    const { container } = render(<EnergyPage sparks={[]} settings={settings} />);
    await flush();
    expect(container.textContent).toContain("Power cost & API savings");
    expect(container.textContent).toContain("$3.20");
    expect(container.textContent).toContain("$6.20");
  });
  it("keeps the new upstream page's money formatting at two decimal places", () => {
    expect(formatMoney(1234, "$" )).toBe("$1,234.00");
    expect(formatMoney(0.1, "$" )).toBe("$0.10");
    expect(formatMoney(0, "€" )).toBe("€0.00");
  });
});
