import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CountermeasureData } from "./mongodb";

// The mock store is module-level state; load a fresh copy for every test.
async function loadStore() {
  vi.resetModules();
  return import("./mongodb");
}

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("in-memory mock database", () => {
  it("connects and exposes the seeded countermeasures", async () => {
    const { connectToDatabase, getCollection } = await loadStore();
    await expect(connectToDatabase()).resolves.toHaveProperty("db");

    const collection = await getCollection<CountermeasureData>("countermeasures");
    expect(await collection.countDocuments()).toBe(3);

    const names = (await collection.find().toArray()).map(m => m.name);
    expect(names).toEqual(["Drone Jamming", "Geofencing", "Aerial Interception"]);
  });

  it("returns a cursor from find() synchronously, like the MongoDB driver (regression)", async () => {
    const { getCollection } = await loadStore();
    const collection = await getCollection<CountermeasureData>("countermeasures");

    // Before Milestone 3 find() was async, so find().toArray() threw at runtime.
    const cursor = collection.find();
    expect(typeof cursor.toArray).toBe("function");
  });

  it("filters with find(query)", async () => {
    const { getCollection } = await loadStore();
    const collection = await getCollection<CountermeasureData>("countermeasures");

    const active = await collection.find({ isActive: true }).toArray();
    expect(active.map(m => m.name)).toEqual(["Drone Jamming"]);
  });

  it("persists updateOne changes across getCollection calls", async () => {
    const { getCollection } = await loadStore();
    const first = await getCollection<CountermeasureData>("countermeasures");

    const result = await first.updateOne({ id: 2 }, { $set: { isActive: true, status: "active" } });
    expect(result.modifiedCount).toBe(1);

    const second = await getCollection<CountermeasureData>("countermeasures");
    const [geofencing] = await second.find({ id: 2 }).toArray();
    expect(geofencing).toMatchObject({ name: "Geofencing", isActive: true, status: "active" });
  });

  it("reports zero modifications when updateOne matches nothing", async () => {
    const { getCollection } = await loadStore();
    const collection = await getCollection<CountermeasureData>("countermeasures");

    const result = await collection.updateOne({ id: 99 }, { $set: { isActive: true } });
    expect(result.modifiedCount).toBe(0);
  });

  it("applies bulkWrite updates and counts the modified documents", async () => {
    const { getCollection } = await loadStore();
    const collection = await getCollection<CountermeasureData>("countermeasures");

    const result = await collection.bulkWrite([
      { updateOne: { filter: { id: 1 }, update: { $set: { isActive: false } } } },
      { updateOne: { filter: { id: 3 }, update: { $set: { isActive: true } } } },
      { updateOne: { filter: { id: 42 }, update: { $set: { isActive: true } } } },
      {},
    ]);

    expect(result.modifiedCount).toBe(2);
    const states = (await collection.find().toArray()).map(m => [m.id, m.isActive]);
    expect(states).toEqual([[1, false], [2, false], [3, true]]);
  });

  it("creates new collections on insert and keeps the data", async () => {
    const { getCollection } = await loadStore();
    const alerts = await getCollection<{ id: number; title: string }>("alerts");
    expect(await alerts.countDocuments()).toBe(0);

    await alerts.insertOne({ id: 1, title: "Unidentified drone" });
    await alerts.insertMany([{ id: 2, title: "Second contact" }]);

    const again = await getCollection<{ id: number; title: string }>("alerts");
    expect(await again.countDocuments()).toBe(2);
  });
});
