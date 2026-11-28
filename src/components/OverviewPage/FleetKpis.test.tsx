import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../api/client", () => ({ fetchFleetEnergy: vi.fn(() => new Promise(() => {})) }));

import { fetchFleetEnergy } from "../../api/client";
import type { FleetEnergy } from "../../api/types";

vi.mock("../../api/llmTokenClient", () => ({ fetchLlmTokenTotals: () => new Promise(() => {}) }));

import { FleetKpis, _resetFleetKpiTrends } from "./FleetKpis";
import { makeSpark } from "../../testing/fixtures";
import { flush, render } from "../../testing/render";

describe("FleetKpis trend samples", () => {
  beforeEach(() => _resetFleetKpiTrends());

  it("adds a sample per snapshot, not per filtered re-render", () => {
    const snap1 = [makeSpark("a"), makeSpark("b")];
    const { container, root } = render(<FleetKpis sparks={snap1} snapshotKey={snap1} />);
    // One sample so far: nothing to draw.
    expect(container.querySelectorAll("svg").length).toBe(0);
    // Same snapshot, new filtered array (typing in the search box): still one sample.
    act(() => root.render(<FleetKpis sparks={[snap1[0]]} snapshotKey={snap1} />));
    act(() => root.render(<FleetKpis sparks={[snap1[1]]} snapshotKey={snap1} />));
    expect(container.querySelectorAll("svg").length).toBe(0);
    // A new snapshot arrives: second sample, the trends draw.
    const snap2 = [makeSpark("a"), makeSpark("b")];
    act(() => root.render(<FleetKpis sparks={snap2} snapshotKey={snap2} />));
    expect(container.querySelectorAll("svg").length).toBeGreaterThan(0);
  });
});

describe("FleetKpis power", () => {
  beforeEach(() => _resetFleetKpiTrends());

  it("reads a dash while current draw is unavailable", () => {
    const unmeasured = [makeSpark("a"), makeSpark("b")];
    for (const s of unmeasured) s.metrics.gpu!.metricAvailability = { powerDraw: false } as never;
    const { container } = render(<FleetKpis sparks={unmeasured} snapshotKey={unmeasured} show={{ decode: false, memory: false, tokens: false }} />);
    expect(container.querySelector(".big-num")!.textContent).toBe("—W");
  });
});


describe("FleetKpis current draw", () => {
  const show = { decode: false, memory: false, tokens: false };
  beforeEach(() => _resetFleetKpiTrends());

  it.each([
    { currentWatts: 337.4, currentWatts30s: 200, expected: "337W" },
    { currentWatts: 337, wall: { currentWatts: 412.7 }, expected: "413W" },
    { currentWatts: 337, wall: { currentWatts: null }, expected: "—W" },
    { currentWatts: 0, expected: "0W" },
  ])("displays energy current draw: $expected", async ({ expected, ...energy }) => {
    vi.mocked(fetchFleetEnergy).mockResolvedValueOnce(energy as FleetEnergy);
    const { container } = render(<FleetKpis sparks={[makeSpark("a")]} show={show} />);
    await flush();
    expect(container.querySelector(".big-num")!.textContent).toBe(expected);
  });

  it("refreshes power and its trend from energy polling, and clears a failed reading", async () => {
    vi.useFakeTimers();
    try {
      vi.mocked(fetchFleetEnergy)
        .mockResolvedValueOnce({ currentWatts: 300 } as FleetEnergy)
        .mockResolvedValueOnce({ currentWatts: 400 } as FleetEnergy)
        .mockRejectedValueOnce(new Error("offline"));
      const { container, root } = render(<FleetKpis sparks={[makeSpark("a")]} show={show} />);
      await flush();
      expect(container.querySelector(".big-num")!.textContent).toBe("300W");
      await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
      expect(container.querySelector(".big-num")!.textContent).toBe("400W");
      expect(container.querySelector("svg")).not.toBeNull();
      await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
      expect(container.querySelector(".big-num")!.textContent).toBe("—W");
      act(() => root.unmount());
    } finally {
      vi.useRealTimers();
    }
  });
});
