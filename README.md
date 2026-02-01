# Sort Benchmark

Benchmarks sorting for large event arrays (default 100,000 events, ~1 KB payload each) with timing and memory stats.

## Quick start

```
npm install
npm run build
node dist/sort-benchmark.js
```

## Options

- `--additional-kb-per-event <n>`: add extra KB to `customProps.custom` (default 0)
- `--number-of-events <n>`: number of events to generate (default 100000)

Example:

```
node dist/sort-benchmark.js --number-of-events 300000 --additional-kb-per-event 2
```

For more deterministic GC snapshots:

```
node --expose-gc dist/sort-benchmark.js
```

## Event shape

```
{
  eventTimestamp: string,
  machineId: string,
  energySource: string,
  location: { lat: number, lng: number },
  engineOn: boolean,
  eventType: string,
  customProps: { custom: string },
  operatingTime: number,
  utilizationTime: number,
  productionTime: number,
  productionWeight: number,
  additionalInfo: { note: string, batchId: string }
}
```

## Output legend

- Create time, sort time, total time
- Memory snapshots: rss, heapTotal, heapUsed, external, arrayBuffers
- Approx heap per event: (heapUsed delta / event count) after allocation
